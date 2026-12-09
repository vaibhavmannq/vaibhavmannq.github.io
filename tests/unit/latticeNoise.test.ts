import { describe, expect, it } from 'vitest';
import {
  grad2Table,
  grad2Vec,
  grad3Table,
  grad3Vec,
  latticeNoise2,
  latticeNoise3,
  mxNoise3Periodic,
  valueNoise3,
  valueTable3,
  zOffset,
} from '../../src/shared/latticeNoise';
import { mxGrad2, mxGrad3, mxNoise2, mxNoise3, mxNoiseVec3 } from '../../src/shared/mxNoise';
import fixture from './fixtures/noiseReadback.json';

/** a fixed spread of points, far from the origin too (the world reads noise at hundreds of cells) */
function points(n: number, span: number, seed = 1): number[][] {
  let s = seed >>> 0;
  const r = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
  return Array.from({ length: n }, () => [(r() - 0.5) * span, (r() - 0.5) * span, (r() - 0.5) * span]);
}

function stats(f: (x: number, y: number, z: number) => number, pts: number[][]) {
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let sq = 0;
  let step = 0;
  const e = 0.05;
  for (const [x, y, z] of pts) {
    const v = f(x, y, z);
    min = Math.min(min, v);
    max = Math.max(max, v);
    sum += v;
    sq += v * v;
    step += Math.abs(f(x + e, y, z) - v) + Math.abs(f(x, y + e, z) - v) + Math.abs(f(x, y, z + e) - v);
  }
  const n = pts.length;
  const mean = sum / n;
  return { min, max, mean, sd: Math.sqrt(sq / n - mean * mean), step: step / (3 * n) };
}

describe('mx port', () => {
  it('the gradient vectors are mx gradients', () => {
    for (let h = 0; h < 16; h++) {
      const [a, b] = grad2Vec(h);
      expect(a * 0.3 + b * -0.7).toBeCloseTo(mxGrad2(h, 0.3, -0.7), 12);
      const g = grad3Vec(h);
      expect(g[0] * 0.3 + g[1] * -0.7 + g[2] * 0.45).toBeCloseTo(mxGrad3(h, 0.3, -0.7, 0.45), 12);
    }
  });
  it('mx_noise_vec3(p).x is mx_noise_float(p)', () => {
    for (const [x, y, z] of points(200, 300)) expect(mxNoiseVec3(x, y, z)[0]).toBe(mxNoise3(x, y, z));
  });
  it('is zero on the lattice and continuous across cells', () => {
    expect(mxNoise3(3, -7, 12)).toBeCloseTo(0, 12);
    expect(mxNoise2(-4, 9)).toBeCloseTo(0, 12);
    expect(Math.abs(mxNoise3(4 - 1e-7, 2.3, 1.1) - mxNoise3(4 + 1e-7, 2.3, 1.1))).toBeLessThan(1e-5);
  });
});

describe('lattice noise (?nz=l)', () => {
  const t2 = grad2Table();
  const t3 = grad3Table();
  it('2D is mx point for point inside the first 255 cells', () => {
    for (const [x, y] of points(500, 500).map(([a, b]) => [Math.abs(a) % 255, Math.abs(b) % 255]))
      expect(latticeNoise2(t2, x, y)).toBeCloseTo(mxNoise2(x, y), 10);
  });
  it('2D wraps every 256 cells', () => {
    expect(latticeNoise2(t2, 3.3 + 256, 7.1 - 512)).toBeCloseTo(latticeNoise2(t2, 3.3, 7.1), 9);
  });
  it('3D on slice z = 0 is mx, and slices move by a hashed offset', () => {
    expect(latticeNoise3(t3, 10.3, 20.6, 0)).toBeCloseTo(mxNoise3(10.3, 20.6, 0), 10);
    expect(zOffset(0)).toEqual([0, 0]);
    const offs = new Set(Array.from({ length: 64 }, (_, z) => zOffset(z).join(',')));
    expect(offs.size).toBeGreaterThan(60);
  });
  it('3D has mx 3D noise’s range, mean, spread and smoothness', () => {
    const pts = points(20000, 2000, 7);
    const a = stats((x, y, z) => mxNoise3(x, y, z), pts);
    const b = stats((x, y, z) => latticeNoise3(t3, x, y, z), pts);
    expect(Math.abs(b.mean)).toBeLessThan(0.01);
    expect(Math.abs(b.sd - a.sd) / a.sd).toBeLessThan(0.03);
    expect(Math.abs(b.step - a.step) / a.step).toBeLessThan(0.03);
    expect(b.max).toBeLessThan(1.05);
    expect(b.min).toBeGreaterThan(-1.05);
  });
});

describe('value noise (?nz=v, the spec’s bake)', () => {
  const size = 64;
  const cells = 16;
  const t = valueTable3(size, cells);
  it('stays near mx inside one period (trilinear error only) and repeats every period', () => {
    let worst = 0;
    let mean = 0;
    const pts = points(4000, 16, 3).map((q) => q.map((c) => Math.abs(c)));
    for (const [x, y, z] of pts) {
      const d = Math.abs(valueNoise3(t, size, cells, x, y, z) - mxNoise3Periodic(x, y, z, cells));
      worst = Math.max(worst, d);
      mean += d / pts.length;
    }
    expect(worst).toBeLessThan(0.15);
    expect(mean).toBeLessThan(0.03);
    expect(valueNoise3(t, size, cells, 1.3 + 16, 2.2, 5.5 - 32)).toBeCloseTo(
      valueNoise3(t, size, cells, 1.3, 2.2, 5.5),
      9,
    );
  });
  it('periodic mx is mx inside the period', () => {
    expect(mxNoise3Periodic(3.3, 4.4, 5.5, 16)).toBe(mxNoise3(3.3, 4.4, 5.5));
  });
});

describe('the GPU agrees (s59 read-back, tests/unit/fixtures/noiseReadback.json)', () => {
  const pts = (fixture as { pts: number[][] }).pts;
  const at = (px: number, py: number) => ({
    p3: [px * 0.37 - 11.3, py * 0.53 + 3.1, (px + py) * 0.21 - 5.7] as const,
    p2: [px * 0.37 + 0.2, py * 0.53 + 0.1] as const,
  });
  const t2 = grad2Table();
  const t3 = grad3Table();
  const vt = valueTable3(64, 16);
  const worst = (f: (row: number[]) => number) => Math.max(...pts.map((r) => Math.abs(f(r))));
  it('the mx port matches three’s mx_noise_float in 3D and 2D', () => {
    expect(worst(([x, y, , m3]) => mxNoise3(...at(x, y).p3) - m3)).toBeLessThan(2e-5);
    expect(worst(([x, y, , , , m2]) => mxNoise2(...at(x, y).p2) - m2)).toBeLessThan(2e-5);
  });
  it('the lattice shader matches its CPU reference', () => {
    expect(worst(([x, y, l3]) => latticeNoise3(t3, ...at(x, y).p3) - l3)).toBeLessThan(2e-5);
    expect(worst(([x, y, , , l2]) => latticeNoise2(t2, ...at(x, y).p2) - l2)).toBeLessThan(2e-5);
    const off = (r: number[]) => {
      const [x, y, z] = at(r[0], r[1]).p3;
      return latticeNoise3(t3, x + 31.4, y + 47.2, z + 11.9) - r[6];
    };
    expect(worst(off)).toBeLessThan(2e-5);
  });
  it('the value shader matches its CPU reference (hardware trilinear, half floats)', () => {
    expect(worst(([x, y, , , , , , v3]) => valueNoise3(vt, 64, 16, ...at(x, y).p3) - v3)).toBeLessThan(0.01);
  });
});
