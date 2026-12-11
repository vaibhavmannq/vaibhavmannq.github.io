import {
  DataTexture,
  LinearFilter,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
  type Texture,
  UnsignedByteType,
} from 'three/webgpu';
import type { FrameState } from '../journey/timeline';
import { STOP_IDS } from '../journey/types';
import { WORLD } from '../shared/base';
import type { SkyMode } from '../world/skyClouds';
import type { Manifest, SkyAmbient } from './manifest';
import type { SkyDecodeReply } from './skyDecode.worker';
import { paintHorizon } from './skyHorizon';

const LAST = STOP_IDS.length - 1;
const inRange = (i: number) => i >= 0 && i <= LAST;

/** The skies to keep loaded: the current stop (or both ends of a flight) first, then its neighbours (spec §12). */
export function skiesToHold(stopIndex: number, kind: 'stop' | 'flight', b: number): number[] {
  // At a stop also fetch the one after next: a flight then asks for nothing new, so no download, decode or GPU upload
  // lands on a moving frame (s04 phone measurement).
  const order =
    kind === 'stop' ? [stopIndex, stopIndex + 1, stopIndex - 1, stopIndex + 2] : [stopIndex, b, b + 1, stopIndex - 1];
  return [...new Set(order)].filter(inRange);
}

/** While a sky is still loading, show the nearest loaded one on the journey, never a black or missing sky. */
export function pickSkyTexture<T>(want: number, loaded: ReadonlyMap<number, T>, fallback: T): T {
  let best: T = fallback;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const [index, value] of loaded) {
    const d = Math.abs(index - want);
    if (d < bestDistance) {
      bestDistance = d;
      best = value;
    }
  }
  return best;
}

export function skyAmbients(manifest: Manifest): SkyAmbient[] {
  return STOP_IDS.map((id) => {
    const sky = manifest.skies[id];
    if (!sky) throw new Error(`manifest has no sky for ${id}`);
    return { ambientSky: sky.ambientSky, ambientGround: sky.ambientGround };
  });
}

export interface SkyStore {
  /** The texture to draw for stop `index`: its own when loaded, else the nearest loaded one. */
  get(index: number): Texture;
  /**
   * Start the loads this frame needs and release skies that are no longer near. `frame` is the hour shown (s62: `When`,
   * or a FrameState): a pair of one hour is a stop's hold list, two hours a ride's.
   */
  update(frame: Pick<FrameState, 'a' | 'b'>): void;
  /** Resolves when stop `index`'s own sky is on the GPU side. */
  ready(index: number): Promise<void>;
  /** Stop `index`'s own sky is loaded (not a stand-in). */
  has(index: number): boolean;
  /**
   * s64 (Stage 3 §4.5): skies to keep, the rest's own hour first, then nearest first (a rest's hour range while its
   * hour bar is offered); fetched one at a time after the rest's own hold list, released when no longer kept or near.
   * `[]` to stop.
   */
  keep(indices: readonly number[]): void;
}

/** Sky photos are 8-bit HDR-encoded data, not colours: no colour space, wrapped around the horizon, one level. */
export function prepareSky(t: Texture): Texture {
  t.colorSpace = NoColorSpace;
  t.wrapS = RepeatWrapping;
  t.generateMipmaps = false;
  t.minFilter = LinearFilter;
  t.magFilter = LinearFilter;
  return t;
}

/** The file a sky mode draws: the clear-sky copy under our own clouds (Task 12), the photo for `?sky=photo`. */
export function skyFileFor(entry: { file: string; clear?: string }, mode: SkyMode): string {
  return mode === 'cards' && entry.clear ? entry.clear : entry.file;
}

export interface SkyStoreOptions {
  /** Which copy of each sky to load (Task 12); the photos when absent. */
  mode?: SkyMode;
  base?: string;
  /** How a sky file becomes a texture; tests pass a controllable fake. */
  loadTexture?: (url: string) => Promise<Texture>;
  /** Wait this long before trying a failed download again. */
  retryMs?: number;
  now?: () => number;
  warn?: (...args: unknown[]) => void;
  /**
   * Called when a sky arrives, to send it to the GPU at once. Loads usually finish while the camera rests, so the
   * upload no longer lands on the first frame of a flight (s04: a 50–80 ms frame at every flight start on WebGL2).
   */
  onLoaded?: (texture: Texture) => void;
}

/**
 * The same decoding as the worker, on the main thread with an ordinary canvas: for browsers without OffscreenCanvas
 * (Safari before 16.4). Slower to upload there, but the sky is the same: rows flipped, soft horizon painted (final
 * review: this path used to skip the painting, and distance faded into the photo's dark nadir).
 */
function canvasLoader(): (url: string) => Promise<Texture> {
  return async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} ${url}`);
    const bitmap = await createImageBitmap(await response.blob());
    const { width, height } = bitmap;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('no 2d context');
    context.setTransform(1, 0, 0, -1, 0, height);
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const data = new Uint8Array(context.getImageData(0, 0, width, height).data.buffer);
    paintHorizon({ width, height, data });
    return skyTextureFromPixels({ width, height, data });
  };
}

/** Raw RGBA rows from the decode worker, already bottom row first, as a texture that uploads them as they are. */
export function skyTextureFromPixels(pixels: { width: number; height: number; data: Uint8Array }): DataTexture {
  const t = new DataTexture(pixels.data, pixels.width, pixels.height, RGBAFormat, UnsignedByteType);
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

/**
 * The sky shown until the first photo arrives: one dusky pixel, sampled exactly like a photo (R121, plan M8 Task 1).
 * Parts pre-built while it sat in the sky's slots must get the shader the real skies need, or they rebuild mid-flight.
 */
export function blankSky(): Texture {
  return prepareSky(skyTextureFromPixels({ width: 1, height: 1, data: new Uint8Array([20, 18, 32, 255]) }));
}

/** Skies decoded to raw bytes in a worker (see skyDecode.worker.ts); one worker serves every sky. */
function workerLoader(): (url: string) => Promise<Texture> {
  const worker = new Worker(new URL('./skyDecode.worker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<number, { resolve: (t: Texture) => void; reject: (e: Error) => void }>();
  let nextId = 0;
  worker.onmessage = (event: MessageEvent<SkyDecodeReply>) => {
    const reply = event.data;
    const entry = waiting.get(reply.id);
    if (!entry) return;
    waiting.delete(reply.id);
    if ('error' in reply) entry.reject(new Error(reply.error));
    else entry.resolve(skyTextureFromPixels(reply));
  };
  return (url) =>
    new Promise<Texture>((resolve, reject) => {
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ id, url: new URL(url, location.href).href });
    });
}

function release(t: Texture): void {
  t.dispose();
  (t.image as ImageBitmap | null)?.close?.();
}

export function createSkyStore(manifest: Manifest, fallback: Texture, options: SkyStoreOptions = {}): SkyStore {
  const base = options.base ?? WORLD;
  const loadTexture =
    options.loadTexture ??
    (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' ? workerLoader() : canvasLoader());
  const retryMs = options.retryMs ?? 3000;
  const now = options.now ?? (() => performance.now());
  const warn = options.warn ?? ((...args: unknown[]) => console.warn(...args));
  const loaded = new Map<number, Texture>();
  const pending = new Map<number, Promise<Texture>>();
  /** When each failed download failed: no new attempt until retryMs has passed (I1: no retry storm, one warning). */
  const failedAt = new Map<number, number>();

  const load = (index: number): Promise<Texture> => {
    const have = loaded.get(index);
    if (have) return Promise.resolve(have);
    const inFlight = pending.get(index);
    if (inFlight) return inFlight;
    const id = STOP_IDS[index];
    const entry = id ? manifest.skies[id] : undefined;
    const file = entry ? skyFileFor(entry, options.mode ?? 'photo') : undefined;
    if (!file) return Promise.reject(new Error(`no sky ${index}`));
    const p = loadTexture(base + file).then(
      (t) => {
        pending.delete(index);
        failedAt.delete(index);
        loaded.set(index, prepareSky(t));
        options.onLoaded?.(t);
        return t;
      },
      (error: unknown) => {
        pending.delete(index);
        failedAt.set(index, now());
        warn('sky failed to load', id, error);
        throw error;
      },
    );
    pending.set(index, p);
    return p;
  };

  let kept: readonly number[] = [];
  const mayTry = (index: number) => {
    const at = failedAt.get(index);
    return at === undefined || now() - at >= retryMs;
  };

  return {
    get: (index) => pickSkyTexture(index, loaded, fallback),
    update(frame) {
      // with a range kept (a rest's hour bar), the rest's own hold list (its own hour first in `kept`): the hour being
      // dragged is inside the range, and its neighbours past the range must not load during a drag
      const at = kept[0];
      const own =
        at !== undefined && inRange(at)
          ? skiesToHold(at, 'stop', at)
          : skiesToHold(frame.a, frame.a === frame.b ? 'stop' : 'flight', frame.b);
      for (const i of own) if (mayTry(i)) load(i).catch(() => undefined);
      // the kept skies one at a time, and only once the frame's own are in (no decode competes with the place's)
      const hold = [...new Set([...own, ...kept.filter(inRange)])];
      if (own.every((i) => loaded.has(i)) && pending.size === 0) {
        const next = kept.find((i) => inRange(i) && !loaded.has(i) && mayTry(i));
        if (next !== undefined) load(next).catch(() => undefined);
      }
      // Release far skies only once every sky this frame needs has arrived: until then the far ones are what is on
      // screen (C1: releasing them first showed the near-black fallback for the whole download).
      if (!own.every((i) => loaded.has(i))) return;
      for (const [i, t] of loaded)
        if (!hold.includes(i)) {
          release(t);
          loaded.delete(i);
        }
    },
    ready: (index) => load(index).then(() => undefined),
    has: (index) => loaded.has(index),
    keep(indices) {
      kept = indices;
    },
  };
}
