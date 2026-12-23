import { WORLD } from '../shared/base';
import type { Manifest } from './manifest';

/** How hard to try for a file. */
export interface FetchOptions {
  /** attempts in all, the first included */
  tries?: number;
  /**
   * Seconds without a single byte before an attempt is given up. Counted from the last byte, not from the start: a slow
   * phone that is still receiving is never cut off, however long the file takes.
   */
  quietS?: number;
  /** ms before the second attempt; three times longer before each one after */
  waitMs?: number;
}

/** For the files the coast can do without (far trees, aurora, weather, light maps): given up sooner, so they hold nothing up. */
export const OPTIONAL: FetchOptions = { tries: 2 };

/** The server answered, and the answer was no. */
class HttpError extends Error {
  readonly status: number;
  constructor(status: number, url: string) {
    super(`${status} ${url}`);
    this.status = status;
  }
}

/** A missing or forbidden file stays so; a busy server, a timeout or a dropped connection may not. */
const worthRetrying = (error: unknown): boolean =>
  !(error instanceof HttpError) || error.status >= 500 || error.status === 408 || error.status === 429;

async function fetchOnce(url: string, quietS: number): Promise<Blob> {
  const stop = new AbortController();
  let quiet = 0;
  // counted in ticks, not by the clock: while the page is busy compiling, the ticks wait along with the bytes
  const ticks = setInterval(() => {
    if (++quiet >= quietS) stop.abort(new Error(`nothing for ${quietS} s: ${url}`));
  }, 1000);
  try {
    const response = await fetch(url, { signal: stop.signal });
    if (!response.ok) throw new HttpError(response.status, url);
    if (!response.body) return await response.blob();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    const reader = response.body.getReader();
    for (;;) {
      quiet = 0;
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }
    return new Blob(chunks, { type: response.headers.get('content-type') ?? '' });
  } finally {
    clearInterval(ticks);
  }
}

/**
 * A file, tried again when the connection drops or goes quiet. Three quiet attempts take ~38 s: a dead connection is known
 * just before the loading screen's cap (45 s, loading/screen.ts), so the stills follow it and not a coast with no land.
 */
export async function fetchFile(
  url: string,
  { tries = 3, quietS = 12, waitMs = 500 }: FetchOptions = {},
): Promise<Blob> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetchOnce(url, quietS);
    } catch (error) {
      if (attempt >= tries || !worthRetrying(error)) throw error;
      await new Promise((r) => setTimeout(r, waitMs * 3 ** (attempt - 1)));
    }
  }
}

/**
 * World files live under /world/ (public/world). Stage A first, then stage B (spec §12); boot.ts orders the calls. The
 * manifest is small and first in line, so silence says more: it is given up before the loading screen's own 30 s
 * (world.css `ld-giveup`).
 */
export async function loadManifest(base = WORLD): Promise<Manifest> {
  return JSON.parse(await (await fetchFile(`${base}manifest.json`, { quietS: 8 })).text()) as Manifest;
}

export async function fetchBinary(path: string, options?: FetchOptions, base = WORLD): Promise<ArrayBuffer> {
  return (await fetchFile(base + path, options)).arrayBuffer();
}

export async function fetchJson<T>(path: string, options?: FetchOptions, base = WORLD): Promise<T> {
  return JSON.parse(await (await fetchFile(base + path, options)).text()) as T;
}
