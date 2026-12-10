import {
  Data3DTexture,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  NearestFilter,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  RGFormat,
} from 'three';
import {
  dot,
  Fn,
  float,
  floor,
  int,
  ivec2,
  mix,
  mx_noise_float,
  mx_noise_vec3,
  texture3D,
  textureLoad,
  uint,
  vec2,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import {
  grad2Table,
  grad3Table,
  LATTICE,
  SLICE_O,
  SLICE_U,
  SLICE_V,
  SLICE_W,
  V2_GAIN,
  V3_GAIN,
  valueTable3,
} from '../shared/latticeNoise';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/**
 * Stage B3 (s59-s60): which noise each file reads. `mx`: three's MaterialX Perlin (the old look, slow to compile).
 * `l`: the same gradient noise with its hash read from a 256² table (`shared/latticeNoise.ts`). `v`: the noise baked
 * into a 64³ periodic texture (16 cells), trilinear. Decided files are fixed here (the owner's verdict per place); the
 * file being judged reads the temporary switch `?nz` (absent = mx); the rest stay mx until their turn.
 */
export type NoiseWay = 'mx' | 'l' | 'v';
export type NoiseFile = 'sea' | 'aurora' | 'lantern' | 'falls' | 'cloudSea';
// owner s60: sea "reduces the time the most"; aurora "go with recommendation" (v, rays a little softer); lantern "go with v"
const DECIDED: Partial<Record<NoiseFile, NoiseWay>> = { sea: 'v', aurora: 'v', lantern: 'v' };
const JUDGING: readonly NoiseFile[] = ['falls'];
const QUERY_WAY: NoiseWay = (() => {
  if (typeof location === 'undefined') return 'mx';
  const v = new URLSearchParams(location.search).get('nz');
  return v === 'l' || v === 'v' ? v : 'mx';
})();
export function wayOf(file: NoiseFile): NoiseWay {
  return DECIDED[file] ?? (JUDGING.includes(file) ? QUERY_WAY : 'mx');
}

function halfTexture(data: Float32Array, w: number, h: number, channels: 1 | 2 | 4): DataTexture {
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = DataUtils.toHalfFloat(data[i] as number);
  const t = new DataTexture(
    half,
    w,
    h,
    channels === 4 ? RGBAFormat : channels === 2 ? RGFormat : RedFormat,
    HalfFloatType,
  );
  t.minFilter = t.magFilter = NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

let tex2: DataTexture | null = null;
let tex3: DataTexture | null = null;
let vol: Data3DTexture | null = null;
const VOL = 64;
const VOL_CELLS = 16;

const fade3 = (t: V3): V3 =>
  t
    .mul(t)
    .mul(t)
    .mul(t.mul(t.mul(6).sub(15)).add(10));

/**
 * the lattice way, 3D: the corners' gradients from the table, slice z shifted by a hashed offset. Inlined, no
 * `setLayout`: three r186 does not declare a texture read inside a laid-out function (`unresolved value
 * 'nodeUniform0'`); the D3D compiler inlines functions anyway.
 */
const lattice3 = Fn(([p]: [V3]) => {
  if (!tex3) tex3 = halfTexture(grad3Table(), LATTICE, LATTICE, 4);
  const t = tex3;
  const i = floor(p).toVar();
  const f = p.sub(i).toVar();
  const ix = int(i.x).toVar();
  const iy = int(i.y).toVar();
  const iz = int(i.z).toVar();
  const offset = (z: Node<'int'>) => {
    const h = uint(z).mul(uint(0x9e3779b1)).toVar();
    return ivec2(int(h.shiftRight(uint(16)).bitAnd(uint(255))), int(h.shiftRight(uint(24)))).toVar();
  };
  const o = [offset(iz), offset(iz.add(1))];
  const g = (dx: number, dy: number, dz: number): F => {
    const oz = o[dz] as Node<'ivec2'>;
    const at = ivec2(
      ix
        .add(dx)
        .add(oz.x)
        .bitAnd(LATTICE - 1),
      iy
        .add(dy)
        .add(oz.y)
        .bitAnd(LATTICE - 1),
    );
    return dot(textureLoad(t, at).xyz, f.sub(vec3(dx, dy, dz)));
  };
  const u = fade3(f).toVar();
  return mix(
    mix(mix(g(0, 0, 0), g(1, 0, 0), u.x), mix(g(0, 1, 0), g(1, 1, 0), u.x), u.y),
    mix(mix(g(0, 0, 1), g(1, 0, 1), u.x), mix(g(0, 1, 1), g(1, 1, 1), u.x), u.y),
    u.z,
  ).mul(0.982);
});

/** the lattice way, 2D: mx's 2D gradients, the same values as mx for 0 ≤ x, y < 255 */
const lattice2 = Fn(([p]: [V2]) => {
  if (!tex2) tex2 = halfTexture(grad2Table(), LATTICE, LATTICE, 2);
  const t = tex2;
  const i = floor(p).toVar();
  const f = p.sub(i).toVar();
  const ix = int(i.x).toVar();
  const iy = int(i.y).toVar();
  const g = (dx: number, dy: number): F =>
    dot(textureLoad(t, ivec2(ix.add(dx).bitAnd(LATTICE - 1), iy.add(dy).bitAnd(LATTICE - 1))).xy, f.sub(vec2(dx, dy)));
  const u = f
    .mul(f)
    .mul(f)
    .mul(f.mul(f.mul(6).sub(15)).add(10))
    .toVar();
  return mix(mix(g(0, 0), g(1, 0), u.x), mix(g(0, 1), g(1, 1), u.x), u.y).mul(0.6616);
});

function volume(): Data3DTexture {
  if (vol) return vol;
  const data = valueTable3(VOL, VOL_CELLS);
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = DataUtils.toHalfFloat(data[i] as number);
  vol = new Data3DTexture(half, VOL, VOL, VOL);
  vol.format = RedFormat;
  vol.type = HalfFloatType;
  vol.wrapS = vol.wrapT = vol.wrapR = RepeatWrapping;
  vol.minFilter = vol.magFilter = LinearFilter;
  vol.generateMipmaps = false;
  vol.unpackAlignment = 1;
  vol.needsUpdate = true;
  return vol;
}

/** the value way: one trilinear read (level 0: also legal in branches and vertex shaders) */
const value3 = (p: V3): F =>
  texture3D(volume(), p.div(VOL_CELLS).add(0.5 / VOL))
    .level(float(0))
    .x.toFloat() as unknown as F;

/**
 * Perlin noise of a 3D point, about -1..1 (mx's range). `tilted` (the value way only): the point turned into an
 * irrational frame first, so planes along the caller's axes (a lantern's faces) do not repeat every 16 cells, with
 * mx 3D's contrast; constants and CPU reference in `shared/latticeNoise.ts` (`valueNoise3t`).
 */
export function noise3(p: V3, way: NoiseWay, tilted = false): F {
  if (way === 'l') return lattice3(p);
  if (way === 'v') return tilted ? value3t(p) : value3(p);
  return mx_noise_float(p);
}

const value3t = (p: V3): F =>
  value3(
    vec3(...SLICE_U)
      .mul(p.x)
      .add(vec3(...SLICE_V).mul(p.y))
      .add(vec3(...SLICE_W).mul(p.z))
      .add(vec3(...SLICE_O)),
  ).mul(V3_GAIN);

/**
 * The value way in 2D: a slice of the 64³ picture tilted at irrational angles (unit vectors `SLICE_U`, `SLICE_V`).
 * An axis-aligned slice repeats exactly every 16 cells (s60: correlation 1.00 at 16, 32, 48 cells along an aurora
 * ray line); the tilted plane never meets its own lattice, so no 2D period (best match 0.91 over 200 cells, mx's own
 * chance level). The gain brings it to mx 2D's contrast (mx 2D is stronger than mx 3D). Constants and CPU reference:
 * `shared/latticeNoise.ts` (`valueNoise2`).
 */
const value2 = (p: V2): F =>
  value3(
    vec3(...SLICE_U)
      .mul(p.x)
      .add(vec3(...SLICE_V).mul(p.y))
      .add(vec3(...SLICE_O)),
  ).mul(V2_GAIN);

/** Perlin noise of a 2D point, about -1..1 */
export function noise2(p: V2, way: NoiseWay): F {
  if (way === 'l') return lattice2(p);
  if (way === 'v') return value2(p);
  return mx_noise_float(p);
}

/** three Perlin noises of a 3D point (mx_noise_vec3's range); the textured ways read three far-apart points */
export function noise3v(p: V3, way: NoiseWay): V3 {
  if (way === 'mx') return mx_noise_vec3(p);
  return vec3(noise3(p, way), noise3(p.add(vec3(31.4, 47.2, 11.9)), way), noise3(p.add(vec3(73.1, 19.6, 53.3)), way));
}

/**
 * Layered noise in 0..1, centred on 0.5, like the `Fac` output of Blender's noise texture (which coast.py's
 * materials are built from): `octaves` layers, each twice as fine and `rough` times as strong as the one before.
 */
export function fbm2(p: V2, octaves: number, rough = 0.5, way: NoiseWay = 'mx'): F {
  let sum: F = float(0);
  let amp = 1;
  let norm = 0;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum = sum.add(noise2(p.mul(freq).add(i * 17.3), way).mul(amp));
    norm += amp;
    amp *= rough;
    freq *= 2;
  }
  return sum.div(norm).mul(0.5).add(0.5);
}

/** Blender's Map Range, clamped: x from a..b onto c..d (a may be greater than b). */
export function remap(x: F, a: number, b: number, c = 0, d = 1): F {
  const t = x
    .sub(a)
    .div(b - a)
    .clamp(0, 1);
  return c === 0 && d === 1 ? t : t.mul(d - c).add(c);
}
