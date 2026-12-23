import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchEarly, fetchFile } from '../../src/assets/loader';
import { worldUrl } from '../../src/assets/worldUrl';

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

describe('asking for a file ahead of its use', () => {
  afterEach(() => void vi.unstubAllGlobals());
  const stub = (answer: (url: string) => Promise<Response> | Response) => {
    const fake = vi.fn(async (url: string) => answer(url));
    vi.stubGlobal('fetch', fake);
    return fake;
  };

  it('fetches once: the reader takes the download already on its way, a later one asks again', async () => {
    const fake = stub((url) => new Response(url));
    await fetchEarly([{ path: 'a.bin' }]);
    expect(fake).toHaveBeenCalledTimes(1);
    expect(await (await fetchFile(worldUrl('a.bin'))).text()).toBe(worldUrl('a.bin'));
    expect(fake).toHaveBeenCalledTimes(1);
    await fetchFile(worldUrl('a.bin'));
    expect(fake).toHaveBeenCalledTimes(2);
  });

  it('waits its turn, but not once its reader has come, and is still fetched once', async () => {
    const fake = stub(() => new Response(''));
    let first = () => {};
    const all = fetchEarly([{ path: 'b.bin' }], new Promise<void>((r) => (first = r)));
    await Promise.resolve();
    expect(fake).toHaveBeenCalledTimes(0);
    await fetchFile(worldUrl('b.bin'));
    first();
    await all;
    expect(fake).toHaveBeenCalledTimes(1);
  });

  it('gives a failure to the reader, and to nobody else', async () => {
    stub(() => new Response('', { status: 404 }));
    await fetchEarly([{ path: 'c.bin' }], Promise.reject(new Error('the wave before'))); // neither rejects
    await expect(fetchFile(worldUrl('c.bin'))).rejects.toThrow('404');
  });

  it('a file waiting its turn on a slow line is not given up while others arrive', async () => {
    vi.useFakeTimers();
    const fake = vi.fn(async (url: string, init?: RequestInit) =>
      url === '/big' ? slowly(Array(30).fill('x'), 1000, init?.signal) : slowly(['y'], 30_000, init?.signal),
    );
    vi.stubGlobal('fetch', fake);
    const both = Promise.all([fetchFile('/big'), fetchFile('/small')]);
    await vi.runAllTimersAsync();
    expect(await (await both)[1].text()).toBe('y');
    expect(fake).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});
