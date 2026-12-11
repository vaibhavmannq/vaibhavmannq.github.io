import { Data3DTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, RepeatWrapping } from 'three';
import { float, mx_noise_float, texture3D, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { SLICE_O, SLICE_U, SLICE_V, SLICE_W, V2_GAIN, V3_GAIN, valueTable3 } from '../shared/valueNoise';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/**
 * Stage B3 (s59-s60): the world's Perlin noise read from a baked picture instead of worked out live. three's
 * MaterialX noise (`mx_noise_float`) is inlined by the D3D compiler into every shader that uses it, and the noisy
 * shaders took ~23 s of cold compile on this laptop (sea ~7 s, aurora ~5 s, the lantern papers ~6 s); the same noise
 * baked into a periodic 64³ R16F texture (512 KB, 16 cells, `shared/valueNoise.ts`) and read with one trilinear fetch
 * compiles in well under a second per shader. The patterns sit in other places than mx's; their character, scale and
 * contrast are kept (the owner judged sea, aurora and lanterns side by side in s60, then took the rest).
 *
 * A straight read repeats every 16 cells (s60: correlation 1.00 at 16, 32, 48 cells along an aurora ray line). Every
 * read goes through a frame tilted at irrational angles, so planes along the caller's axes (the sea, the ground, a
 * lantern's faces) have no period (unit-tested), with gains to mx's contrast (mx 2D is stronger than mx 3D). Worley
 * noise (the sea's foam cells) is still three's `mx_worley_noise_*`.
 */

let vol: Data3DTexture | null = null;
const VOL = 64;
const VOL_CELLS = 16;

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

/** one trilinear read (level 0: also legal in branches and vertex shaders) */
const value3 = (p: V3): F =>
  texture3D(volume(), p.div(VOL_CELLS).add(0.5 / VOL))
    .level(float(0))
    .x.toFloat() as unknown as F;

/** Perlin noise of a 3D point, about -1..1 (mx's range and contrast); CPU reference `valueNoise3t` */
export function noise3(p: V3): F {
  return value3(
    vec3(...SLICE_U)
      .mul(p.x)
      .add(vec3(...SLICE_V).mul(p.y))
      .add(vec3(...SLICE_W).mul(p.z))
      .add(vec3(...SLICE_O)),
  ).mul(V3_GAIN);
}

/** Perlin noise of a 2D point, about -1..1 (mx 2D's contrast); CPU reference `valueNoise2` */
export function noise2(p: V2): F {
  return value3(
    vec3(...SLICE_U)
      .mul(p.x)
      .add(vec3(...SLICE_V).mul(p.y))
      .add(vec3(...SLICE_O)),
  ).mul(V2_GAIN);
}

/** three Perlin noises of a 3D point (mx_noise_vec3's range): three far-apart reads */
export function noise3v(p: V3): V3 {
  return vec3(noise3(p), noise3(p.add(vec3(31.4, 47.2, 11.9))), noise3(p.add(vec3(73.1, 19.6, 53.3))));
}

/**
 * Layered noise in 0..1, centred on 0.5, like the `Fac` output of Blender's noise texture (which coast.py's
 * materials are built from): `octaves` layers, each twice as fine and `rough` times as strong as the one before.
 */
export function fbm2(p: V2, octaves: number, rough = 0.5): F {
  let sum: F = float(0);
  let amp = 1;
  let norm = 0;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum = sum.add(noise2(p.mul(freq).add(i * 17.3)).mul(amp));
    norm += amp;
    amp *= rough;
    freq *= 2;
  }
  return sum.div(norm).mul(0.5).add(0.5);
}

/**
 * `fbm2` on three's live MaterialX Perlin (the pre-B3 noise, exactly): the aurora only. s63, owner, from the live-vs-baked
 * video pairs: "live for aurora, baked for the rest" (the baked picture flattened its rays' gaps and colour bands). It
 * costs the aurora ~4 s more cold compile; `render/prime.ts` primes mx_noise_float so its two passes share one text.
 */
export function fbm2Live(p: V2, octaves: number, rough = 0.5): F {
  let sum: F = float(0);
  let amp = 1;
  let norm = 0;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum = sum.add(mx_noise_float(p.mul(freq).add(i * 17.3)).mul(amp));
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
