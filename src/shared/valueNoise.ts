import { mxFade, mxGrad3, mxHash3 } from './mxNoise';

/**
 * Stage B3 (s59-s60): the world's noise, baked. three's MaterialX Perlin (ported in `mxNoise.ts`) made periodic and
 * written into a 64³ texture (16 cells, 4 texels a cell), which `world/noise.ts` reads with trilinear filtering; and
 * CPU references of what the shader reads, for the unit tests. Chosen by the owner per place in s60 (sea, aurora,
 * lanterns, then "v for all remaining parts") over three's live mx noise: the cold compile of the noisy shaders fell
 * from ~23 s to ~3 s on this laptop. (s59 also tried a 256² gradient-hash table, `?nz=l`: kept today's grain but
 * compiled ~1 s slower per shader; removed in s60.)
 */

const lerp = (a: number, b: number, s: number): number => a * (1 - s) + b * s;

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
