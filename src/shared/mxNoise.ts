/**
 * A CPU port of three r186's MaterialX Perlin noise (`mx_noise_float`, `mx_noise_vec3`: the integer-hash gradient
 * noise in `nodes/materialx/lib/mx_noise.js`), written to give the same values as the GPU (tests/unit/mxNoise.test.ts
 * checks it against values read back from the GPU). Stage B3 (s59) builds the noise textures from it.
 */

const rotl = (x: number, k: number): number => ((x << k) | (x >>> (32 - k))) >>> 0;

function bjfinal(a0: number, b0: number, c0: number): number {
  let a = a0 >>> 0;
  let b = b0 >>> 0;
  let c = c0 >>> 0;
  c = ((c ^ b) - rotl(b, 14)) >>> 0;
  a = ((a ^ c) - rotl(c, 11)) >>> 0;
  b = ((b ^ a) - rotl(a, 25)) >>> 0;
  c = ((c ^ b) - rotl(b, 16)) >>> 0;
  a = ((a ^ c) - rotl(c, 4)) >>> 0;
  b = ((b ^ a) - rotl(a, 14)) >>> 0;
  c = ((c ^ b) - rotl(b, 24)) >>> 0;
  return c;
}

/** `mx_hash_int(x, y)` */
export function mxHash2(x: number, y: number): number {
  const seed = (0xdeadbeef + (2 << 2) + 13) >>> 0;
  return bjfinal(seed + (x >>> 0), seed + (y >>> 0), seed);
}

/** `mx_hash_int(x, y, z)` */
export function mxHash3(x: number, y: number, z: number): number {
  const seed = (0xdeadbeef + (3 << 2) + 13) >>> 0;
  return bjfinal(seed + (x >>> 0), seed + (y >>> 0), seed + (z >>> 0));
}

/** `mx_gradient_float_0`: the 2D gradient picked by the hash's low 3 bits, dotted with (x, y) */
export function mxGrad2(hash: number, x: number, y: number): number {
  const h = hash & 7;
  const u = h < 4 ? x : y;
  const v = 2 * (h < 4 ? y : x);
  return (h & 1 ? -u : u) + (h & 2 ? -v : v);
}

/** `mx_gradient_float_1`: the 3D gradient picked by the hash's low 4 bits, dotted with (x, y, z) */
export function mxGrad3(hash: number, x: number, y: number, z: number): number {
  const h = hash & 15;
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return (h & 1 ? -u : u) + (h & 2 ? -v : v);
}

/** `mx_fade`: 6t^5 - 15t^4 + 10t^3 */
export const mxFade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

const lerp = (a: number, b: number, s: number): number => a * (1 - s) + b * s;

/** `mx_noise_float(vec2)`: about -1..1 */
export function mxNoise2(px: number, py: number): number {
  const X = Math.floor(px);
  const Y = Math.floor(py);
  const fx = px - X;
  const fy = py - Y;
  const u = mxFade(fx);
  const v = mxFade(fy);
  const r = lerp(
    lerp(mxGrad2(mxHash2(X, Y), fx, fy), mxGrad2(mxHash2(X + 1, Y), fx - 1, fy), u),
    lerp(mxGrad2(mxHash2(X, Y + 1), fx, fy - 1), mxGrad2(mxHash2(X + 1, Y + 1), fx - 1, fy - 1), u),
    v,
  );
  return 0.6616 * r;
}

/** `mx_noise_float(vec3)`: about -1..1. Also `mx_noise_vec3(p).x` (its x uses the same hash's low bits). */
export function mxNoise3(px: number, py: number, pz: number): number {
  return mxNoise3Channel(px, py, pz, 0);
}

/** `mx_noise_vec3(vec3)` */
export function mxNoiseVec3(px: number, py: number, pz: number): [number, number, number] {
  return [mxNoise3Channel(px, py, pz, 0), mxNoise3Channel(px, py, pz, 8), mxNoise3Channel(px, py, pz, 16)];
}

/** one channel of `mx_noise_vec3`: the hash's byte at `shift` picks the gradient (`mx_hash_vec3`) */
function mxNoise3Channel(px: number, py: number, pz: number, shift: number): number {
  const X = Math.floor(px);
  const Y = Math.floor(py);
  const Z = Math.floor(pz);
  const fx = px - X;
  const fy = py - Y;
  const fz = pz - Z;
  const g = (dx: number, dy: number, dz: number) =>
    mxGrad3((mxHash3(X + dx, Y + dy, Z + dz) >>> shift) & 0xff, fx - dx, fy - dy, fz - dz);
  const u = mxFade(fx);
  const v = mxFade(fy);
  const w = mxFade(fz);
  const r = lerp(
    lerp(lerp(g(0, 0, 0), g(1, 0, 0), u), lerp(g(0, 1, 0), g(1, 1, 0), u), v),
    lerp(lerp(g(0, 0, 1), g(1, 0, 1), u), lerp(g(0, 1, 1), g(1, 1, 1), u), v),
    w,
  );
  return 0.982 * r;
}
