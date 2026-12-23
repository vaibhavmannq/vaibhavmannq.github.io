import { cameraPosition, Fn, float, If, mix, normalWorld, positionWorld, smoothstep, uniform, vec2 } from 'three/tsl';
import {
  DataArrayTexture,
  LinearFilter,
  NoColorSpace,
  type Node,
  RGBAFormat,
  UnsignedByteType,
  Vector2,
} from 'three/webgpu';
import { fetchEarly, fetchFile, fetchJson, OPTIONAL, takeEarly } from '../assets/loader';
import { worldUrl } from '../assets/worldUrl';
import { toThree, type Vec3 } from '../journey/types';
import type { Tier } from '../quality/tiers';
import type { BakedDecodeReply, BakedDecodeRequest } from './bakedDecode.worker';
import { slotTexture } from './slotTexture';

/**
 * Baked light (plan world-to-100 Task 11, C5): the key light's soft shadows and the sky's occlusion, worked out once by
 * tools/world/bake_light.py. Each texel holds the height above which a point there sees the key light (h), the penumbra's
 * half-width in height (w), and the share of the sky it sees (ao). A point at height z is lit by smoothstep(h − w, h + w,
 * z), so grass, rocks and trees at any height read the same map. One map per hour whose key can cast a shadow (Golden,
 * Sunset, Night, Midnight, Sunrise), over the whole base at 4 m and that hour's place at 1 m; a ride blends the two
 * maps whose keys lie nearest the light now (ruling s29: shadows hold through rides).
 */

export interface LightMapMeta {
  lo: number;
  /** metres per step of the 16-bit shadow height */
  hStep: number;
  coarse: { x0: number; y0: number; step: number; nx: number; ny: number };
  fine: { step: number; n: number };
  hours: string[];
  /** toward each hour's key light, coast axes (x east, y north, z up) */
  keys: Record<string, Vec3>;
  /** each hour's fine window: its south-west corner, coast metres */
  windows: Record<string, [number, number]>;
  /** one pair of key maps per hour, fetched one hour at a time (Phase 2 Task 11e), and the shared coarse sky share */
  files: { aoCoarse: string; hours: Record<string, { keyCoarse: string; keyFine: string }> };
}

/**
 * Pure: the order to fetch the hours' maps in (Task 11e): the opening stop's own hour if it has one, then the lit hours
 * ahead along the journey, then those behind (a visitor mostly rides forward; a keyless stop needs the next lit one).
 */
export function lightOrder(opening: string, stops: readonly string[], hours: readonly string[]): string[] {
  const at = Math.max(0, stops.indexOf(opening));
  const ahead = stops.slice(at).filter((s) => hours.includes(s));
  const behind = stops
    .slice(0, at)
    .reverse()
    .filter((s) => hours.includes(s));
  const rest = hours.filter((h) => !ahead.includes(h) && !behind.includes(h));
  return [...ahead, ...behind, ...rest];
}

const DEG = Math.PI / 180;
/** A map whose key is further than this from the light now weighs nothing (plan Task 11). */
export const BLEND_REACH = 10 * DEG;
/** …and weighs fully inside this. */
const BLEND_FULL = 5 * DEG;
/** Where a shaded point is looked up: moved off its surface along its normal, so a sunny face never shades itself. */
const NORMAL_OFFSET = 0.5;
/**
 * …and further off a steep face (up to 3 m off a vertical one): the big rocks are solid height in the bake (2 m cells,
 * filtered), so a cliff's own sunny face read its own top and went black (s30, Golden's headland).
 */
const FACE_OFFSET = 2.5;
/**
 * How deep each hour's baked shadow goes (1: the key wholly blocked). An art knob, as games set shadow strength per time
 * of day: at Sunset the sun is 1° up and the rise shades the whole meadow, which went muddy against the render's warm
 * foreground (s30), so its shadows let some of the sun through.
 */
export const SHADOW_DEPTH: Readonly<Record<string, number>> = {
  golden: 1,
  sunset: 0.55,
  night: 1,
  midnight: 1,
  sunrise: 1,
};
/** The fine map hands over to the coarse one over this many metres inside its edge. */
const FINE_EDGE = 32;
/**
 * Within this many metres of the eye a shadow reads four texels and blends them; past it, one (a 4 m texel is under a
 * pixel there). On low, none: one texel everywhere (`nearTapsFor`; low draws at a reduced size, where the blend hardly
 * shows, and low is where this laptop has the least room, s30).
 */
export const NEAR_TAPS = 200;
export const nearTapsFor = (tier: Tier): number => (tier === 0 ? 0 : NEAR_TAPS);

const sstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const angle = (a: Vec3, b: Vec3) => {
  const la = Math.hypot(...a) || 1;
  const lb = Math.hypot(...b) || 1;
  return Math.acos(Math.min(1, Math.max(-1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb))));
};

/**
 * Pure: which two maps to read for the key light now and how. `a` is the nearest map, `b` the next; `t` the share of
 * b; `weight` how much of the blended shadow shows (1 within 5° of a map's key, 0 beyond 10°: a light far from every
 * baked one, as when the moon hands over to another moon, shows no baked shadow rather than a wrong one).
 */
export function shadowBlend(
  keyNow: Vec3,
  keys: readonly Vec3[],
  /** which maps have arrived (Task 11e); one not yet here weighs nothing: no shadow rather than a wrong one */
  present?: readonly boolean[],
): { a: number; b: number; t: number; weight: number } {
  const order = keys
    .map((k, i) => ({ i, ang: angle(keyNow, k) }))
    // the shader reads layer b only mid-blend, so the second map must have arrived too
    .filter((o) => present?.[o.i] ?? true)
    .sort((p, q) => p.ang - q.ang);
  if (order.length === 0) return { a: 0, b: 0, t: 0, weight: 0 };
  const first = order[0] as { i: number; ang: number };
  const second = order[1] ?? first;
  const reach = (ang: number) => sstep(BLEND_REACH, BLEND_FULL, ang);
  // inverse-angle weights, each faded by its reach: continuous as the key moves and as maps come into reach
  const qa = reach(first.ang) / Math.max(first.ang, 1e-4);
  const qb = second === first ? 0 : reach(second.ang) / Math.max(second.ang, 1e-4);
  return {
    a: first.i,
    b: second.i,
    t: qa + qb > 0 ? qb / (qa + qb) : 0,
    weight: reach(first.ang),
  };
}

/**
 * Pure: how much a key of this strength (light.ts keyStrength) needs its shadow: none for a key that is off (a sun below
 * the horizon), so the shader skips the reads (s30: First light's sun lies 5° from Golden's and read its maps for
 * nothing; on the phone the ride on to Sunrise fell to 52 fps).
 */
export function keyShines(keyStrength: number): number {
  const t = Math.min(1, Math.max(0, (keyStrength - 0.02) / 0.18));
  return t * t * (3 - 2 * t);
}

/** Pure: a texel's shadow height and penumbra from its bytes (bake_light.py encode_key). */
export function decodeTexel(r: number, g: number, b: number, lo: number, hStep: number): { h: number; w: number } {
  return { h: lo + (r * 256 + g) * hStep, w: b / 10 };
}

/** A decoded map for the CPU twin (tests): texel centres at x0 + (i + 0.5) · step. */
export interface PlainMap {
  x0: number;
  y0: number;
  step: number;
  nx: number;
  ny: number;
  h: ArrayLike<number>;
  w: ArrayLike<number>;
  ao: ArrayLike<number>;
}

/** Pure twin of the shader's lookup: each of the four texels' shadow at height z, blended bilinearly; 1 outside. */
export function bakedAt(map: PlainMap | null, x: number, y: number, z: number): { shadow: number; ao: number } {
  if (!map) return { shadow: 1, ao: 1 };
  if (x < map.x0 || y < map.y0 || x > map.x0 + map.nx * map.step || y > map.y0 + map.ny * map.step)
    return { shadow: 1, ao: 1 };
  const fx = (x - map.x0) / map.step - 0.5;
  const fy = (y - map.y0) / map.step - 0.5;
  const i = Math.min(Math.max(Math.floor(fx), 0), map.nx - 2);
  const j = Math.min(Math.max(Math.floor(fy), 0), map.ny - 2);
  const u = Math.min(Math.max(fx - i, 0), 1);
  const v = Math.min(Math.max(fy - j, 0), 1);
  let shadow = 0;
  let ao = 0;
  for (const [di, dj, wt] of [
    [0, 0, (1 - u) * (1 - v)],
    [1, 0, u * (1 - v)],
    [0, 1, (1 - u) * v],
    [1, 1, u * v],
  ] as const) {
    const k = (j + dj) * map.nx + i + di;
    const h = map.h[k] as number;
    const w = map.w[k] as number;
    shadow += wt * sstep(h - w, h + w, z);
    ao += wt * (map.ao[k] as number);
  }
  return { shadow, ao };
}

type F = Node<'float'>;
type V2 = Node<'vec2'>;

function placeholder(): DataArrayTexture {
  // lit everywhere (h = lo), the whole sky seen
  const t = new DataArrayTexture(new Uint8Array([0, 0, 3, 255]), 1, 1, 1);
  return setUp(t);
}

function setUp(t: DataArrayTexture): DataArrayTexture {
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  // Linear, read only at texel centres (so each read is that texel's bytes): with Nearest on both, three r186 takes the
  // textureLoad path for "unfilterable" textures, whose cached size variable leaks between materials (s30: the meadow
  // and grove shaders failed with "unresolved value nodeUniformN").
  t.magFilter = LinearFilter;
  t.minFilter = LinearFilter;
  t.generateMipmaps = false;
  t.colorSpace = NoColorSpace;
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

type Img = { data: Uint8ClampedArray; width: number; height: number };

/**
 * A layered texture with every layer lit everywhere (h = lo, a 0.3 m penumbra) until its hour's map arrives (Task 11e);
 * the alpha holds the sky's share (north-up image → rows south to north), the same in every layer, or 1 without one.
 */
export function emptyLayers(w: number, h: number, layers: number, ao: Img | null): DataArrayTexture {
  const out = new Uint8Array(w * h * layers * 4);
  new Uint32Array(out.buffer).fill(0xff030000); // bytes 0, 0, 3, 255 (little-endian, as every browser here)
  if (ao)
    for (let j = 0; j < h; j++) {
      const asrc = (h - 1 - j) * w * 4;
      for (let i = 0; i < w; i++) out[(j * w + i) * 4 + 3] = ao.data[asrc + i * 4] as number;
    }
  const layerBytes = w * h * 4;
  for (let l = 1; l < layers; l++) out.copyWithin(l * layerBytes, 0, layerBytes);
  return setUp(new DataArrayTexture(out, w, h, layers));
}

/** Writes one hour's key map (a north-up image) into its layer's RGB and marks that layer alone for upload. */
export function fillLayer(tex: DataArrayTexture, key: Img, layer: number): void {
  const { width: w, height: h } = tex.image as { width: number; height: number };
  const out = (tex.image as { data: Uint8Array }).data;
  for (let j = 0; j < h; j++) {
    const src = (h - 1 - j) * w * 4; // north-up image row → grid row j
    const dst = (layer * h + j) * w * 4;
    for (let i = 0; i < w; i++) {
      out[dst + i * 4] = key.data[src + i * 4] as number;
      out[dst + i * 4 + 1] = key.data[src + i * 4 + 1] as number;
      out[dst + i * 4 + 2] = key.data[src + i * 4 + 2] as number;
    }
  }
  tex.addLayerUpdate(layer);
  tex.needsUpdate = true;
}

/**
 * The baked light as TSL: `shadow` (the key's share, 0..1) and `ao` (the sky's share) at the shaded point, from
 * placeholder maps until `setMaps` hands over the real ones (the shaders never change: the texture slots keep their
 * names, R121's slotTexture). `update(keyDir)` picks the maps for the light now, three.js axes.
 */
export function createBakedLight() {
  const coarseTex = slotTexture(placeholder(), 'baked-coarse');
  const fineTex = slotTexture(placeholder(), 'baked-fine');
  const u = {
    layerA: uniform(0, 'int'),
    layerB: uniform(0, 'int'),
    t: uniform(0),
    weight: uniform(0),
    fineA: uniform(new Vector2(1e7, 1e7)),
    fineB: uniform(new Vector2(1e7, 1e7)),
    fineN: uniform(1),
    fineStep: uniform(1),
    coarse0: uniform(new Vector2(1e7, 1e7)),
    coarseN: uniform(new Vector2(1, 1)),
    coarseStep: uniform(4),
    lo: uniform(0),
    hStep: uniform(0.1),
    /** metres within which a shadow reads four texels (nearTapsFor: 0 on low); a uniform, so a tier change builds nothing */
    nearTaps: uniform(NEAR_TAPS),
  };
  let keys: Vec3[] = [];
  let windows: [number, number][] = [];
  let depths: number[] = [];
  let present: boolean[] = [];

  /**
   * The key's share at height z from four texels around xy in one layer, each decoded and tested, then blended
   * bilinearly (a 16-bit height split over two bytes cannot be filtered by the hardware). `oneTexel`: the nearest
   * texel alone, a quarter of the reads, for plants (per vertex, on grass, its 1 m / 4 m steps never show).
   */
  const shadowLookup = (
    tex: typeof coarseTex,
    layer: Node<'int'>,
    origin: V2,
    step: F,
    size: V2,
    xy: V2,
    z: F,
    oneTexel: boolean,
    /**
     * past NEAR_TAPS metres one texel is enough (a 4 m texel is under a pixel there); null: always four. A factory, built
     * afresh at each read (s43b: one shared node was first built inside the coarse map's branch, and the fine map's and
     * the second hour's reads found it unassigned, false: four taps everywhere)
     */
    far: (() => F) | null,
  ): F => {
    const nearest = (): F => {
      const at = xy.sub(origin).div(step).floor().clamp(vec2(0), size.sub(1)).add(0.5).div(size);
      const c = tex.sample(at).depth(layer);
      const h = c.r
        .mul(255 * 256)
        .add(c.g.mul(255))
        .mul(u.hStep)
        .add(u.lo);
      const w = c.b.mul(25.5);
      return smoothstep(h.sub(w), h.add(w), z) as F;
    };
    if (oneTexel) return nearest();
    const out = float(1).toVar();
    const four = () => {
      const f = xy.sub(origin).div(step).sub(0.5);
      const i0 = f.floor().clamp(vec2(0), size.sub(2));
      const fr = f.sub(i0).clamp(0, 1);
      const texel = (di: number, dj: number) => {
        const c = tex.sample(i0.add(vec2(di + 0.5, dj + 0.5)).div(size)).depth(layer);
        const h = c.r
          .mul(255 * 256)
          .add(c.g.mul(255))
          .mul(u.hStep)
          .add(u.lo);
        const w = c.b.mul(25.5);
        return smoothstep(h.sub(w), h.add(w), z);
      };
      const bottom = mix(texel(0, 0), texel(1, 0), fr.x);
      const top = mix(texel(0, 1), texel(1, 1), fr.x);
      out.assign(mix(bottom, top, fr.y));
    };
    if (!far) {
      four();
    } else {
      If(far(), () => {
        out.assign(nearest());
      }).Else(four);
    }
    return out as unknown as F;
  };
  /** The sky's share: one read, filtered by the hardware (a plain byte; the textures are linear, s30). */
  const aoLookup = (tex: typeof coarseTex, layer: Node<'int'>, origin: V2, step: F, size: V2, xy: V2): F =>
    tex.sample(xy.sub(origin).div(step).div(size)).depth(layer).a as F;
  /** 0 outside a window, 1 deeper than `edge` metres inside it. */
  const inside = (xy: V2, origin: V2, extent: V2, edge: number): F => {
    const d = xy.sub(origin).min(origin.add(extent).sub(xy));
    return smoothstep(0, edge, d.x.min(d.y)) as F;
  };
  /** One layer's value at xy: the fine map inside its window, the coarse one outside, 1 beyond both. */
  const layered = (fineOrigin: V2, xy: V2, read: (tex: typeof coarseTex, origin: V2, step: F, size: V2) => F): F => {
    const out = float(1).toVar();
    const fw = inside(xy, fineOrigin, vec2(u.fineN.mul(u.fineStep)), FINE_EDGE);
    If(fw.lessThan(1), () => {
      const cw = inside(xy, u.coarse0, u.coarseN.mul(u.coarseStep), 8);
      out.assign(mix(float(1), read(coarseTex, u.coarse0, u.coarseStep, u.coarseN), cw));
    });
    If(fw.greaterThan(0), () => {
      out.assign(mix(out, read(fineTex, fineOrigin, u.fineStep, vec2(u.fineN)), fw));
    });
    return out as unknown as F;
  };

  /**
   * The key's share at a point (three.js axes, already off its surface): read only while a baked key is in reach (a
   * uniform branch: Dusk, Blue hour, First light and Before dawn skip it), and the second map only mid-blend.
   */
  const makeShadowAt = (oneTexel: boolean) =>
    Fn(([p]: [Node<'vec3'>]) => {
      const xy = vec2(p.x, p.z.negate());
      const z = p.y as F;
      const far = oneTexel ? null : () => cameraPosition.sub(p).length().greaterThan(u.nearTaps) as unknown as F;
      const s = float(1).toVar();
      If(u.weight.greaterThan(0.001), () => {
        const read = (layer: Node<'int'>) => (tex: typeof coarseTex, o: V2, st: F, size: V2) =>
          shadowLookup(tex, layer, o, st, size, xy, z, oneTexel, far);
        const v = layered(u.fineA, xy, read(u.layerA)).toVar();
        If(u.t.greaterThan(0.001), () => {
          v.assign(mix(v, layered(u.fineB, xy, read(u.layerB)), u.t));
        });
        s.assign(mix(float(1), v, u.weight));
      });
      return s;
    });
  const shadowAt = makeShadowAt(false);
  /**
   * Plants (per vertex, every blade): one read of the coarse 4 m map in the nearest hour's layer, shadow and sky's share
   * from the same texel, no branches (s30, phone at ultra: the full lookup on every grass vertex cost ~3 fps on the
   * Sunset → Dusk ride and tipped the governor to mid; grass hides 4 m steps).
   */
  const plantAt = (p: Node<'vec3'>): Node<'vec2'> => {
    const xy = vec2(p.x, p.z.negate());
    const f = xy.sub(u.coarse0).div(u.coarseStep);
    const at = f.floor().clamp(vec2(0), u.coarseN.sub(1)).add(0.5).div(u.coarseN);
    const c = coarseTex.sample(at).depth(u.layerA);
    const h = c.r
      .mul(255 * 256)
      .add(c.g.mul(255))
      .mul(u.hStep)
      .add(u.lo);
    const w = c.b.mul(25.5);
    const lit = smoothstep(h.sub(w), h.add(w), p.y);
    const out = inside(xy, u.coarse0, u.coarseN.mul(u.coarseStep), 8);
    return vec2(mix(float(1), lit, u.weight.mul(out)), mix(float(1), c.a, out)) as Node<'vec2'>;
  };
  /** The sky's share at a point: the same in every hour's map, so the nearest map's layer alone. */
  const aoAt = Fn(([p]: [Node<'vec3'>]) => {
    const xy = vec2(p.x, p.z.negate());
    return layered(u.fineA, xy, (tex, o, st, size) => aoLookup(tex, u.layerA, o, st, size, xy));
  });
  const steep = float(1).sub(normalWorld.y.abs());
  const off = positionWorld.add(normalWorld.mul(steep.mul(FACE_OFFSET).add(NORMAL_OFFSET)));

  return {
    /** the key light's share at the shaded point (1 = lit) */
    shadow: shadowAt(off) as F,
    /**
     * The key's share from one coarse texel of the nearest hour (the plants' read): for soft extras that repeat the
     * shadow on top of the light itself, the rock's rim and the turf's backlit glow (s31, 11d: their full four-texel
     * lookups, with the sky's drift, cost the phone its tier on the ride into the cave).
     */
    shadowCheap: plantAt(off).x as F,
    /** the sky's share at the shaded point (1 = open sky) */
    ao: aoAt(off) as F,
    /** (shadow, ao) at any point: for parts that light themselves per vertex (meadow, grove), whose normals are bent */
    at: plantAt,
    uniforms: u,
    get ready() {
      return keys.length > 0;
    },
    setMaps(meta: LightMapMeta, coarse: DataArrayTexture, fine: DataArrayTexture) {
      coarseTex.value = coarse;
      fineTex.value = fine;
      keys = meta.hours.map((h) => toThree(meta.keys[h] as Vec3));
      windows = meta.hours.map((h) => meta.windows[h] as [number, number]);
      depths = meta.hours.map((h) => SHADOW_DEPTH[h] ?? 1);
      present = meta.hours.map(() => false);
      u.fineN.value = meta.fine.n;
      u.fineStep.value = meta.fine.step;
      u.coarse0.value.set(meta.coarse.x0, meta.coarse.y0);
      u.coarseN.value.set(meta.coarse.nx, meta.coarse.ny);
      u.coarseStep.value = meta.coarse.step;
      u.lo.value = meta.lo;
      u.hStep.value = meta.hStep;
    },
    /** Layer i's maps have reached the GPU: from now on it may be read (Task 11e). */
    markPresent(i: number) {
      present[i] = true;
    },
    /** Picks the maps for the key light now (three.js axes). */
    update(keyDir: Vec3, keyStrength = 1) {
      if (keys.length === 0) return;
      const b = shadowBlend(keyDir, keys, present);
      u.layerA.value = b.a;
      u.layerB.value = b.b;
      u.t.value = b.t;
      u.weight.value = b.weight * ((depths[b.a] ?? 1) * (1 - b.t) + (depths[b.b] ?? 1) * b.t) * keyShines(keyStrength);
      const wa = windows[b.a] as [number, number];
      const wb = windows[b.b] as [number, number];
      u.fineA.value.set(wa[0], wa[1]);
      u.fineB.value.set(wb[0], wb[1]);
    },
  };
}

export type BakedLight = ReturnType<typeof createBakedLight>;

type Decoded = { data: Uint8ClampedArray; width: number; height: number };

/** The decoding worker (bakedDecode.worker.ts), made on first use; null where workers are missing (then the page decodes). */
let decoder: Worker | null | undefined;
const decoding = new Map<number, { resolve: (d: Decoded) => void; reject: (e: Error) => void }>();
let decodeId = 0;

function decodeWorker(): Worker | null {
  if (decoder !== undefined) return decoder;
  try {
    decoder = new Worker(new URL('./bakedDecode.worker.ts', import.meta.url), { type: 'module' });
    decoder.onmessage = (event: MessageEvent<BakedDecodeReply>) => {
      const r = event.data;
      const job = decoding.get(r.id);
      decoding.delete(r.id);
      if (!job) return;
      if ('error' in r) job.reject(new Error(r.error));
      else job.resolve({ data: r.data, width: r.width, height: r.height });
    };
  } catch {
    decoder = null;
  }
  return decoder;
}

/** Reads a map's pixels exactly (no colour management, no premultiplying), in a worker where there is one. */
async function pixels(path: string): Promise<Decoded> {
  const url = worldUrl(path);
  const w = decodeWorker();
  if (!w) return pixelsHere(url);
  const blob = await takeEarly(url);
  const id = ++decodeId;
  return new Promise<Decoded>((resolve, reject) => {
    decoding.set(id, { resolve, reject });
    w.postMessage({ id, file: blob ?? new URL(url, location.href).href } satisfies BakedDecodeRequest);
  });
}

/** The same on the main thread (its canvas read-back waits for the GPU: a 0.3-1.6 s frame while the world draws). */
async function pixelsHere(url: string): Promise<Decoded> {
  const blob = await fetchFile(url, OPTIONAL);
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = new OffscreenCanvas(bmp.width, bmp.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  return { data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height };
}

export interface BakedMaps {
  meta: LightMapMeta;
  coarse: DataArrayTexture;
  fine: DataArrayTexture;
  /** the hours in fetch order (lightOrder) */
  order: string[];
  /** Fetches one hour's pair and writes it into its layer; resolves with the layer's index (to `markPresent` once uploaded). */
  loadHour(hour: string): Promise<number>;
}

/**
 * Asks for what the opening view reads of the baked light, ahead of `loadBakedMaps`: the list of maps, then the sky's
 * share and the first hour's pair, which start once `after` has settled. Resolves with the list once they are asked for.
 */
export async function askForLight(
  opening: string,
  stops: readonly string[],
  after?: Promise<unknown>,
): Promise<LightMapMeta> {
  const meta = await fetchJson<LightMapMeta>('light/light.json', OPTIONAL);
  const first = meta.files.hours[lightOrder(opening, stops, meta.hours)[0] ?? ''];
  const maps = [meta.files.aoCoarse, first?.keyCoarse, first?.keyFine].filter((path) => path !== undefined);
  void fetchEarly(
    maps.map((path) => ({ path, options: OPTIONAL })),
    after,
  );
  return meta;
}

/**
 * The baked maps (public/world/light/), one hour at a time (Task 11e): the layered textures are made empty with the sky's
 * share, then each hour's pair joins its layer as it arrives. Yields between the steps (the lantern room draws, R216).
 */
export async function loadBakedMaps(
  asked: Promise<LightMapMeta>,
  yieldTask: () => Promise<void>,
  opening: string,
  stops: readonly string[],
): Promise<BakedMaps> {
  const meta = await asked;
  const ao = await pixels(meta.files.aoCoarse);
  await yieldTask();
  const n = meta.hours.length;
  const coarse = emptyLayers(meta.coarse.nx, meta.coarse.ny, n, ao);
  await yieldTask();
  const fine = emptyLayers(meta.fine.n, meta.fine.n, n, null);
  return {
    meta,
    coarse,
    fine,
    order: lightOrder(opening, stops, meta.hours),
    async loadHour(hour) {
      const f = meta.files.hours[hour];
      const l = meta.hours.indexOf(hour);
      if (!f || l < 0) throw new Error(`no light map for ${hour}`);
      const [kc, kf] = await Promise.all([pixels(f.keyCoarse), pixels(f.keyFine)]);
      await yieldTask();
      fillLayer(coarse, kc, l);
      await yieldTask();
      fillLayer(fine, kf, l);
      return l;
    },
  };
}
