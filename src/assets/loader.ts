import type { Manifest } from './manifest';
import { worldUrl } from './worldUrl';

/** How hard to try for a file. */
export interface FetchOptions {
  /** attempts in all, the first included */
  tries?: number;
  /**
   * Seconds without a single byte before an attempt is given up. Counted from the last byte of any file, not from the
   * start: a slow phone that is still receiving is never cut off, however long the file takes or waits behind others.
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

/** Counts the pieces received, whatever file they belong to: many files share one slow line, and some wait their turn. */
let pieces = 0;

async function fetchOnce(url: string, quietS: number): Promise<Blob> {
  const stop = new AbortController();
  let quiet = 0;
  let heard = pieces;
  // counted in ticks, not by the clock: while the page is busy compiling, the ticks wait along with the bytes
  const ticks = setInterval(() => {
    if (heard !== pieces) quiet = 0;
    heard = pieces;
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
      pieces++;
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
async function fetchNow(url: string, { tries = 3, quietS = 12, waitMs = 500 }: FetchOptions = {}): Promise<Blob> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetchOnce(url, quietS);
    } catch (error) {
      if (attempt >= tries || !worthRetrying(error)) throw error;
      await new Promise((r) => setTimeout(r, waitMs * 3 ** (attempt - 1)));
    }
  }
}

/** A file the opening view needs, and how hard its loader tries for it. */
export interface EarlyFile {
  path: string;
  options?: FetchOptions;
}

/** Files asked for ahead of their use, by address: each starts once, and goes to the first `fetchFile` of its address. */
const early = new Map<string, () => Promise<Blob>>();

/**
 * Asks for `files` once `after` has settled, before the code that reads them runs. Nothing else changes: their loaders
 * call `fetchFile` where they always did, take the download already on its way, and get its failure there too. A file
 * whose loader comes before `after` starts at once. Resolves when all have arrived or failed.
 */
export async function fetchEarly(files: readonly EarlyFile[], after?: Promise<unknown>): Promise<void> {
  const begin = files.map(({ path, options }) => {
    const url = worldUrl(path);
    let coming: Promise<Blob> | null = null;
    const start = () => {
      if (!coming) {
        coming = fetchNow(url, options);
        coming.catch(() => undefined); // handled where the file is read
      }
      return coming;
    };
    early.set(url, start);
    return start;
  });
  await after?.catch(() => undefined);
  await Promise.allSettled(begin.map((start) => start()));
}

/** Takes the download of `url` begun early, if there is one (for the loaders that would fetch it in a worker). */
export function takeEarly(url: string): Promise<Blob> | null {
  const start = early.get(url);
  early.delete(url);
  return start?.() ?? null;
}

export function fetchFile(url: string, options?: FetchOptions): Promise<Blob> {
  return takeEarly(url) ?? fetchNow(url, options);
}

/** Throws unless a file has the length its counts ask for (a file and a manifest of two versions, or a cut-off file). */
export function expectBytes(path: string, got: number, want: number): void {
  if (got !== want) throw new Error(`${path}: ${got} bytes, not the ${want} the manifest's counts ask for`);
}

/**
 * World files live under /world/ (public/world). Stage A first, then stage B (spec §12); boot.ts orders the calls. The
 * manifest is small and first in line, so silence says more: it is given up before the loading screen's own 30 s
 * (world.css `ld-giveup`).
 */
export async function loadManifest(): Promise<Manifest> {
  return JSON.parse(await (await fetchFile(worldUrl('manifest.json'), { quietS: 8 })).text()) as Manifest;
}

export async function fetchBinary(path: string, options?: FetchOptions): Promise<ArrayBuffer> {
  return (await fetchFile(worldUrl(path), options)).arrayBuffer();
}

export async function fetchJson<T>(path: string, options?: FetchOptions): Promise<T> {
  return JSON.parse(await (await fetchFile(worldUrl(path), options)).text()) as T;
}
