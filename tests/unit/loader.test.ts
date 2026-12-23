import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchFile } from '../../src/assets/loader';

/** A response whose bytes arrive one chunk every `everyMs` (never, for a hung connection). */
function slowly(chunks: string[], everyMs: number, signal?: AbortSignal | null): Response {
  const body = new ReadableStream<Uint8Array>({
    async start(c) {
      signal?.addEventListener('abort', () => c.error(signal.reason));
      for (const chunk of chunks) {
        await new Promise((r) => setTimeout(r, everyMs));
        if (signal?.aborted) return;
        c.enqueue(new TextEncoder().encode(chunk));
      }
      c.close();
    },
  });
  return new Response(body, { headers: { 'content-type': 'text/plain' } });
}

describe('fetching a world file', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const stub = (answer: (n: number, init?: RequestInit) => Promise<Response> | Response) => {
    let n = 0;
    const fake = vi.fn(async (_url: string, init?: RequestInit) => answer(++n, init));
    vi.stubGlobal('fetch', fake);
    return fake;
  };

  it('tries again after a dropped connection and a busy server', async () => {
    const fake = stub((n) => {
      if (n === 1) throw new TypeError('Failed to fetch');
      return n === 2 ? new Response('', { status: 503 }) : new Response('land');
    });
    const got = fetchFile('/a.bin');
    await vi.runAllTimersAsync();
    expect(await (await got).text()).toBe('land');
    expect(fake).toHaveBeenCalledTimes(3);
  });

  it('gives up after its tries, and at once on a file that is not there', async () => {
    const down = stub(() => {
      throw new TypeError('Failed to fetch');
    });
    const lost = expect(fetchFile('/a.bin')).rejects.toThrow('Failed to fetch');
    await vi.runAllTimersAsync();
    await lost;
    expect(down).toHaveBeenCalledTimes(3);

    const missing = stub(() => new Response('', { status: 404 }));
    await expect(fetchFile('/b.bin')).rejects.toThrow('404 /b.bin');
    expect(missing).toHaveBeenCalledTimes(1);
  });

  it('never cuts off a slow file that is still arriving', async () => {
    // 60 s in all, a chunk every 15 s
    const fake = stub((_n, init) => slowly(['l', 'a', 'n', 'd'], 15_000, init?.signal));
    const got = fetchFile('/a.bin', { quietS: 20 });
    await vi.runAllTimersAsync();
    const file = await got;
    expect(await file.text()).toBe('land');
    expect(file.type).toBe('text/plain');
    expect(fake).toHaveBeenCalledTimes(1);
  });

  it('leaves a connection that went quiet and tries a new one', async () => {
    const fake = stub((n, init) => (n === 1 ? slowly(['x'], 10 ** 9, init?.signal) : new Response('land')));
    const got = fetchFile('/a.bin', { quietS: 20 });
    await vi.advanceTimersByTimeAsync(19_000);
    expect(fake).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(await (await got).text()).toBe('land');
    expect(fake).toHaveBeenCalledTimes(2);
  });
});
