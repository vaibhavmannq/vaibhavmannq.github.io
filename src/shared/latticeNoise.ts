import { mxFade, mxGrad3, mxHash2, mxHash3 } from './mxNoise';

/**
 * Stage B3 (s59): the noise's tables, built on the CPU from the mx port, and CPU references of what the shader reads
 * from them (`world/noise.ts`). Two ways, measured side by side on the sea (`?nz=l`, `?nz=v`):
 *
 * - lattice (`l`): mx's gradient noise with its integer hash replaced by a 256² table of gradients (GPU Gems 2
 *   ch. 26's permutation texture, one 2D table). 3D folds z into the table with a per-z offset (iq's offset trick,
 *   the offset hashed so the slices have no shared shift). Same gradients, fade and scale as mx: the same grain,
 *   period 256 cells, but other patterns than mx's (only 2D matches it point for point, within the first 256 cells).
 * - value (`v`, the spec's plan): the noise itself baked into a periodic 3D texture, read with trilinear filtering.
 */

export const LATTICE = 256;

/** gradient of mx's 2D hash as a vector (mxGrad2(h, x, y) = gx·x + gy·y) */
export function grad2Vec(hash: number): [number, number] {
  const h = hash & 7;
  const su = h & 1 ? -1 : 1;
  const sv = h & 2 ? -1 : 1;
  return h < 4 ? [su, 2 * sv] : [2 * sv, su];
}

/** gradient of mx's 3D hash as a vector (mxGrad3(h, x, y, z) = g·(x, y, z)) */
export function grad3Vec(hash: number): [number, number, number] {
  const g: [number, number, number] = [0, 0, 0];
  const h = hash & 15;
  const ua = h < 8 ? 0 : 1;
  const va = h < 4 ? 1 : h === 12 || h === 14 ? 0 : 2;
  g[ua] += h & 1 ? -1 : 1;
  g[va] += h & 2 ? -1 : 1;
  return g;
}

/** RG per cell: the 2D gradient at lattice point (i, j) = mx's at (i, j) */
export function grad2Table(): Float32Array {
  const t = new Float32Array(LATTICE * LATTICE * 2);
  for (let j = 0; j < LATTICE; j++)
    for (let i = 0; i < LATTICE; i++) {
      const [gx, gy] = grad2Vec(mxHash2(i, j));
      t[(j * LATTICE + i) * 2] = gx;
      t[(j * LATTICE + i) * 2 + 1] = gy;
    }
  return t;
}

/** RGBA per cell (A unused): the 3D gradient for slice z = 0 at (i, j) = mx's at (i, j, 0) */
export function grad3Table(): Float32Array {
  const t = new Float32Array(LATTICE * LATTICE * 4);
  for (let j = 0; j < LATTICE; j++)
    for (let i = 0; i < LATTICE; i++) {
      const g = grad3Vec(mxHash3(i, j, 0));
      t.set(g, (j * LATTICE + i) * 4);
    }
  return t;
}

/** slice z's offset into the table (0, 0 at z = 0): a multiplicative hash's top bytes */
export function zOffset(z: number): [number, number] {
  const h = Math.imul(z, 0x9e3779b1) >>> 0;
  return [(h >>> 16) & 255, h >>> 24];
}

const lerp = (a: number, b: number, s: number): number => a * (1 - s) + b * s;
const wrap = (i: number): number => i & (LATTICE - 1);

/** what `noise2` reads in the shader (lattice): equals mxNoise2 for 0 ≤ x, y < 255 */
export function latticeNoise2(t2: Float32Array, px: number, py: number): number {
  const X = Math.floor(px);
  const Y = Math.floor(py);
  const fx = px - X;
  const fy = py - Y;
  const g = (dx: number, dy: number) => {
    const k = (wrap(Y + dy) * LATTICE + wrap(X + dx)) * 2;
    return t2[k] * (fx - dx) + t2[k + 1] * (fy - dy);
  };
  const u = mxFade(fx);
  return 0.6616 * lerp(lerp(g(0, 0), g(1, 0), u), lerp(g(0, 1), g(1, 1), u), mxFade(fy));
}

/** what `noise3` reads in the shader (lattice) */
export function latticeNoise3(t3: Float32Array, px: number, py: number, pz: number): number {
  const X = Math.floor(px);
  const Y = Math.floor(py);
  const Z = Math.floor(pz);
  const fx = px - X;
  const fy = py - Y;
  const fz = pz - Z;
  const o = [zOffset(Z), zOffset(Z + 1)];
  const g = (dx: number, dy: number, dz: number) => {
    const [ox, oy] = o[dz];
    const k = (wrap(Y + dy + oy) * LATTICE + wrap(X + dx + ox)) * 4;
    return t3[k] * (fx - dx) + t3[k + 1] * (fy - dy) + t3[k + 2] * (fz - dz);
  };
  const u = mxFade(fx);
  const v = mxFade(fy);
  return (
    0.982 *
    lerp(
      lerp(lerp(g(0, 0, 0), g(1, 0, 0), u), lerp(g(0, 1, 0), g(1, 1, 0), u), v),
      lerp(lerp(g(0, 0, 1), g(1, 0, 1), u), lerp(g(0, 1, 1), g(1, 1, 1), u), v),
      mxFade(fz),
    )
  );
}

/** mx's 3D noise made periodic: its lattice wrapped every `cells` cells */
export function mxNoise3Periodic(px: number, py: number, pz: number, cells: number): number {
  const X = Math.floor(px);
  const Y = Math.floor(py);
  const Z = Math.floor(pz);
  const fx = px - X;
  const fy = py - Y;
  const fz = pz - Z;
  const m = (i: number) => ((i % cells) + cells) % cells;
  const g = (dx: number, dy: number, dz: number) =>
    mxGrad3(mxHash3(m(X + dx), m(Y + dy), m(Z + dz)), fx - dx, fy - dy, fz - dz);
  const u = mxFade(fx);
  const v = mxFade(fy);
  return (
    0.982 *
    lerp(
      lerp(lerp(g(0, 0, 0), g(1, 0, 0), u), lerp(g(0, 1, 0), g(1, 1, 0), u), v),
      lerp(lerp(g(0, 0, 1), g(1, 0, 1), u), lerp(g(0, 1, 1), g(1, 1, 1), u), v),
      mxFade(fz),
    )
  );
}

/** the value way: a periodic 3D texture `size`³ holding `cells`³ cells of mx's noise (texel centres) */
export function valueTable3(size: number, cells: number): Float32Array {
  const t = new Float32Array(size * size * size);
  const s = cells / size;
  for (let k = 0; k < size; k++)
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) t[(k * size + j) * size + i] = mxNoise3Periodic(i * s, j * s, k * s, cells);
  return t;
}

/** what the shader's trilinear read of the value texture gives at p (in cells), on the CPU */
export function valueNoise3(t: Float32Array, size: number, cells: number, px: number, py: number, pz: number): number {
  const s = size / cells;
  const x = px * s;
  const y = py * s;
  const z = pz * s;
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const Z = Math.floor(z);
  const m = (i: number) => ((i % size) + size) % size;
  const a = (dx: number, dy: number, dz: number) => t[(m(Z + dz) * size + m(Y + dy)) * size + m(X + dx)];
  const fx = x - X;
  const fy = y - Y;
  return lerp(
    lerp(lerp(a(0, 0, 0), a(1, 0, 0), fx), lerp(a(0, 1, 0), a(1, 1, 0), fx), fy),
    lerp(lerp(a(0, 0, 1), a(1, 0, 1), fx), lerp(a(0, 1, 1), a(1, 1, 1), fx), fy),
    z - Z,
  );
}

/**
 * The value way in 2D (s60): a plane through the periodic picture tilted at irrational angles, so the 2D noise has no
 * period (an axis-aligned slice repeats every `cells` cells). `SLICE_U` = (1, φ-1, √2-1) normalised; `SLICE_V` =
 * (-0.3, 0.9, -0.2) made orthogonal to it, normalised. The gain brings it to mx 2D's contrast (s.d. ~0.24 → ~0.32).
 */
export const SLICE_U = [0.8023, 0.49585, 0.33233] as const;
export const SLICE_V = [-0.42898, 0.8661, -0.25662] as const;
export const SLICE_O = [5.3, 2.9, 0.37] as const;
export const V2_GAIN = 1.33;

/** what the shader's 2D value noise gives at (x, y), on the CPU */
export function valueNoise2(t: Float32Array, size: number, cells: number, px: number, py: number): number {
  const c = (k: 0 | 1 | 2) => (SLICE_U[k] as number) * px + (SLICE_V[k] as number) * py + (SLICE_O[k] as number);
  return valueNoise3(t, size, cells, c(0), c(1), c(2)) * V2_GAIN;
}

/**
 * The value way in 3D, tilted (s60, for surfaces whose planes run along local axes: the lantern papers' faces): the
 * point turned into the frame (`SLICE_U`, `SLICE_V`, `SLICE_W`) first, so an axis plane of the caller is a tilted
 * plane of the picture and has no period. The gain brings it to mx 3D's contrast (s.d. ~0.239 → ~0.264). The sea uses
 * the plain way (owner-approved as it was).
 */
export const SLICE_W = [-0.41508, 0.06332, 0.90758] as const;
export const V3_GAIN = 1.105;

/** what the shader's tilted 3D value noise gives at p, on the CPU */
export function valueNoise3t(t: Float32Array, size: number, cells: number, px: number, py: number, pz: number): number {
  const c = (k: 0 | 1 | 2) =>
    (SLICE_U[k] as number) * px + (SLICE_V[k] as number) * py + (SLICE_W[k] as number) * pz + (SLICE_O[k] as number);
  return valueNoise3(t, size, cells, c(0), c(1), c(2)) * V3_GAIN;
}
