import {
  abs,
  cameraPosition,
  cameraViewMatrix,
  dot,
  float,
  int,
  max,
  mix,
  normalize,
  normalWorld,
  positionWorld,
  pow,
  sign,
  sqrt,
  texture,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  type Node,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  UnsignedByteType,
} from 'three/webgpu';
import { WORLD } from '../shared/base';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/**
 * Scanned surfaces (s44, the world audit's item 2; D70: the AAA bar): CC0 texture sets (Poly Haven, packed by
 * tools/world/prep_surfaces.py): albedo, and RGBA normal x, normal y, roughness, occlusion. Projected three ways
 * (triplanar: the rock and the terrain have no UVs) at two scales so no repeat shows, and added to each material as
 * detail: the albedo relative to its own mean (the hour's art colour stays, the grain is real), the normal bent by the
 * scan's (whiteout blend), roughness and occlusion from the scan. Behind `?w2=1` while judged.
 */
export const W2 = typeof location !== 'undefined' && new URLSearchParams(location.search).get('w2') !== '0';

/** What the device says about its GPU (pipeline.ts reads it from the WebGPU device). */
export interface GpuHints {
  backend: 'webgpu' | 'webgl2';
  coarsePointer: boolean;
  /** GPUAdapterInfo's vendor and architecture, lower case ('' when the browser hides them) */
  vendor: string;
  architecture: string;
}

/**
 * Pure: whether this visit loads the scanned surfaces (S2, s45, owner agreed). On this laptop's Intel UHD they cost two
 * thirds of the frames (20-23 fps against a steady 60 without: the rock's and ground's shaders read 70-117 texels a
 * pixel), so they stay on only on discrete NVIDIA and AMD graphics (D71: good on this laptop, better on strong machines).
 * Integrated graphics, phones, unknown GPUs and the WebGL2 path go without. `?w2=1` and `?w2=0` decide over the device.
 */
export function scansFor(search: string, gpu: GpuHints): boolean {
  const q = new URLSearchParams(search).get('w2');
  if (q === '1') return true;
  if (q === '0') return false;
  if (gpu.backend !== 'webgpu' || gpu.coarsePointer) return false;
  return gpu.vendor === 'nvidia' || gpu.vendor === 'amd';
}
/** `?w2k=albedo,normal,keep` while tuning: the scans' strengths (default 1, 1) and how much of the painted ground
 * detail stays under them (default 1: all of it) */
export const W2K = (() => {
  const k = (typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('w2k') ?? ''))
    .split(',')
    .map(Number.parseFloat);
  const v = (i: number, d: number) => (Number.isFinite(k[i]) ? (k[i] as number) : d);
  return { albedo: v(0, 1), normal: v(1, 1), keep: v(2, 1) };
})();

export const SURFACE_NAMES = ['rock', 'strata', 'moss', 'sand', 'shingle', 'turf', 'soil'] as const;
export type SurfaceName = (typeof SURFACE_NAMES)[number];
/**
 * Each set's brightness swing, as an exponent on its ratio to the mean: measured spread (log std of luminance) brought
 * to about 0.3, so no set speckles. lichen_rock's white lichen runs ×0.14 to ×3.4 its mean: basalt does not, and the
 * columns' joints drowned in it.
 */
const CONTRAST: Record<SurfaceName, number> = {
  rock: 0.3,
  strata: 0.6,
  moss: 1,
  sand: 1,
  shingle: 0.88,
  turf: 0.95,
  soil: 1,
};
/** How much of each set's own hue swing stays (the rock's orange lichen is not our basalt's; moss and turf keep theirs). */
const CHROMA: Record<SurfaceName, number> = { rock: 0.4, strata: 0.5, moss: 1, sand: 1, shingle: 1, turf: 1, soil: 1 };
/** One set: its layer in the two shared arrays (albedo, packed normal), so every set costs no extra sampler. */
export interface SurfaceSet {
  a: Texture;
  n: Texture;
  layer: number;
  contrast: number;
  chroma: number;
}
export type Surfaces = Record<SurfaceName, SurfaceSet>;

let loaded: Surfaces | null = null;
/** the sets, once boot has loaded them (null: the materials as before) */
export const surfaces = (): Surfaces | null => loaded;

/**
 * Loads every set into two texture arrays (albedo; normal, roughness, occlusion): a material samples them through two
 * samplers whatever the number of sets (WebGPU allows 16 per stage; seven sets as separate textures took 14).
 */
export async function loadSurfaces(base = `${WORLD}surfaces/`): Promise<Surfaces> {
  const decode = async (url: string): Promise<ImageBitmap> => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  };
  const bitmaps = await Promise.all(
    SURFACE_NAMES.map(async (name) => [await decode(`${base}${name}_a.webp`), await decode(`${base}${name}_n.webp`)]),
  );
  performance.mark('surf:decoded');
  const size = bitmaps[0]?.[0]?.width ?? 2048;
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
  const layer = size * size * 4;
  const pack = (which: 0 | 1): Uint8Array => {
    const data = new Uint8Array(layer * SURFACE_NAMES.length);
    bitmaps.forEach((pair, i) => {
      const bm = pair[which] as ImageBitmap;
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(bm, 0, 0, size, size);
      data.set(ctx.getImageData(0, 0, size, size).data, i * layer);
    });
    return data;
  };
  const array = (data: Uint8Array, srgb: boolean): DataArrayTexture => {
    const t = new DataArrayTexture(data, size, size, SURFACE_NAMES.length);
    t.type = UnsignedByteType;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = 16;
    t.generateMipmaps = true;
    t.flipY = false;
    t.needsUpdate = true;
    return t;
  };
  const a = array(pack(0), true);
  const n = array(pack(1), false);
  performance.mark('surf:packed');
  for (const pair of bitmaps) for (const bm of pair) bm.close();
  loaded = Object.fromEntries(
    SURFACE_NAMES.map((name, i) => [name, { a, n, layer: i, contrast: CONTRAST[name], chroma: CHROMA[name] }]),
  ) as unknown as Surfaces;
  return loaded;
}

/** One surface read three ways at one scale (metres per repeat): albedo, world normal, roughness, occlusion. */
export interface SurfaceSample {
  albedo: V3;
  normal: V3;
  rough: F;
  ao: F;
}

/** Triplanar read of a set at `metres` per repeat, around world point `p` with geometric world normal `n`. */
function tri(set: SurfaceSet, metres: number, p: V3, n: V3, rot: number): SurfaceSample {
  // the blend: sharp toward the dominant axis (pow 4), so the three projections never smear into each other
  const w0 = pow(abs(n), vec3(4));
  const w = w0.div(dot(w0, vec3(1)).max(1e-4));
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const r = (u: V2): V2 => vec2(u.x.mul(c).sub(u.y.mul(s)), u.x.mul(s).add(u.y.mul(c))).div(metres) as V2;
  const uvX = r(vec2(p.z, p.y));
  const uvY = r(vec2(p.x, p.z));
  const uvZ = r(vec2(p.x, p.y));
  const L = int(set.layer);
  const aX = texture(set.a, uvX).depth(L).rgb;
  const aY = texture(set.a, uvY).depth(L).rgb;
  const aZ = texture(set.a, uvZ).depth(L).rgb;
  const nX = texture(set.n, uvX).depth(L);
  const nY = texture(set.n, uvY).depth(L);
  const nZ = texture(set.n, uvZ).depth(L);
  const albedo = aX.mul(w.x).add(aY.mul(w.y)).add(aZ.mul(w.z)) as V3;
  const unpack = (t: Node<'vec4'>): V3 => {
    const xy = t.xy.mul(2).sub(1).mul(W2K.normal);
    return vec3(xy, sqrt(float(1).sub(dot(xy, xy)).max(0))) as V3;
  };
  // whiteout blend (Golus 2017): each projection's tangent normal over the geometric normal's matching components
  const sg = sign(n);
  const tX = unpack(nX);
  const tY = unpack(nY);
  const tZ = unpack(nZ);
  const bX = vec3(tX.xy.add(vec2(n.z, n.y)), abs(tX.z).mul(abs(n.x)));
  const bY = vec3(tY.xy.add(vec2(n.x, n.z)), abs(tY.z).mul(abs(n.y)));
  const bZ = vec3(tZ.xy.add(vec2(n.x, n.y)), abs(tZ.z).mul(abs(n.z)));
  const normal = normalize(
    vec3(bX.z.mul(sg.x), bX.y, bX.x)
      .mul(w.x)
      .add(vec3(bY.x, bY.z.mul(sg.y), bY.y).mul(w.y))
      .add(vec3(bZ.x, bZ.y, bZ.z.mul(sg.z)).mul(w.z)),
  ) as V3;
  const rough = nX.z.mul(w.x).add(nY.z.mul(w.y)).add(nZ.z.mul(w.z)) as F;
  const ao = nX.w.mul(w.x).add(nY.w.mul(w.y)).add(nZ.w.mul(w.z)) as F;
  return { albedo, normal, rough, ao };
}

/**
 * A set read at two scales (`metres` and 3.7× it, turned), mixed so neither repeat shows; the albedo as a ratio to the
 * set's mean (its smallest mip), so multiplying it into a material keeps that material's colour on average.
 */
export function surfaceAt(set: SurfaceSet, metres: number, p: V3 = worldP(), n: V3 = normalWorld as V3): SurfaceSample {
  const a = tri(set, metres, p, n, 0.0);
  const b = tri(set, metres * 3.7, p, n, 1.1);
  const mean = texture(set.a, vec2(0.5)).depth(int(set.layer)).level(float(14)).rgb.max(vec3(0.02));
  const ratio = mix(a.albedo, b.albedo, 0.4).div(mean);
  // the brightness swing calmed per set (CONTRAST), the hue swing per set (CHROMA)
  const lum = dot(ratio, vec3(0.2126, 0.7152, 0.0722)).max(1e-3);
  const albedo = mix(vec3(1), ratio.div(lum), set.chroma).mul(pow(lum, float(set.contrast))) as V3;
  return {
    albedo: mix(vec3(1), albedo, W2K.albedo) as V3,
    normal: normalize(mix(a.normal, b.normal, 0.35)) as V3,
    rough: mix(a.rough, b.rough, 0.4) as F,
    ao: mix(a.ao, b.ao, 0.4) as F,
  };
}

/** Two samples mixed by `t` (0 → a, 1 → b). */
export function mixSurface(a: SurfaceSample, b: SurfaceSample, t: F): SurfaceSample {
  return {
    albedo: mix(a.albedo, b.albedo, t) as V3,
    normal: normalize(mix(a.normal, b.normal, t)) as V3,
    rough: mix(a.rough, b.rough, t) as F,
    ao: mix(a.ao, b.ao, t) as F,
  };
}

/** The world point as three.js axes (the projections run on it). */
export const worldP = (): V3 => positionWorld as unknown as V3;

/** A world normal as the view-space normal a material's `normalNode` takes. */
export const toViewNormal = (n: V3): V3 => normalize(cameraViewMatrix.mul(vec4(n, 0)).xyz) as V3;

/** A detail's strength faded with distance (gone by `far` m, whole inside `near`): far ground stays as it was. */
export const nearFade = (near: number, far: number): F => {
  const d = positionWorld.sub(cameraPosition).length();
  return max(
    float(0),
    float(1).sub(
      d
        .sub(near)
        .div(far - near)
        .max(0),
    ),
  ) as F;
};
