import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fovFor } from '../../src/journey/camera';
import { SHOTS } from '../../src/journey/shots';
import { createDrawnHeightSampler, type GridMeta } from '../../src/world/heights';
import { nearRockField, nearRockMesh, nearRocksInPlay, nearRocksOn } from '../../src/world/nearRocks';

const manifest = JSON.parse(readFileSync('public/world/manifest.json', 'utf8'));
const meta: GridMeta = manifest.base.heights;
const q = new Uint16Array(readFileSync('public/world/base/heights.bin').buffer.slice(0));
const drawn = createDrawnHeightSampler(q, meta);

describe("Blue hour's near rocks (Task 19g)", () => {
  const field = nearRockField(drawn);
  const built = nearRockMesh(field);
  const s = SHOTS.bluehour;
  const [cx, cy] = s.cam;
  const yaw = (s.look[0] * Math.PI) / 180;
  const nAll = built.position.length / 3;
  /** each rock's vertex range */
  const span = (i: number) => [built.starts[i] as number, (built.starts[i + 1] as number | undefined) ?? nAll] as const;

  it('lays 3–7 rocks, 4–25 m out, standing in the water on the flats', () => {
    expect(field.length).toBeGreaterThanOrEqual(3);
    expect(field.length).toBeLessThanOrEqual(7);
    for (const r of field) {
      const d = Math.hypot(r.x - cx, r.y - cy);
      expect(d).toBeGreaterThanOrEqual(4);
      expect(d).toBeLessThanOrEqual(25);
      expect(r.ground).toBeLessThan(-0.1);
      expect(r.w).toBeGreaterThanOrEqual(0.3);
      expect(r.w).toBeLessThanOrEqual(1.2);
    }
  });

  it('keeps the middle third of the straight frame clear, toward the arch', () => {
    const tanH = Math.tan((fovFor(s.lens, 16 / 9) * Math.PI) / 360) * (16 / 9);
    field.forEach((_, i) => {
      const [a, b] = span(i);
      for (let v = a; v < b; v++) {
        const o = v * 3;
        const dx = (built.position[o] as number) - cx;
        const dy = (built.position[o + 1] as number) - cy;
        const fwd = dx * Math.sin(yaw) + dy * Math.cos(yaw);
        const right = dx * Math.cos(yaw) - dy * Math.sin(yaw);
        expect(fwd).toBeGreaterThan(0);
        expect(Math.abs(right / fwd / tanH)).toBeGreaterThan(1 / 3);
      }
    });
  });

  it('half in the water, every top below the eye (below the horizon line)', () => {
    field.forEach((r, i) => {
      let lo = Number.POSITIVE_INFINITY;
      let hi = Number.NEGATIVE_INFINITY;
      const [a, b] = span(i);
      for (let v = a; v < b; v++) {
        const z = built.position[v * 3 + 2] as number;
        lo = Math.min(lo, z);
        hi = Math.max(hi, z);
      }
      expect(lo).toBeLessThan(r.ground); // the foot in the sand: none floats
      expect(hi).toBeGreaterThan(0.05);
      expect(hi).toBeLessThanOrEqual(r.top + 1e-6);
      expect(hi).toBeLessThan(s.eyeZ - 0.1);
    });
  });

  it('is broken basalt: flat facets facing many ways, tops tilted, not a smooth lump', () => {
    field.forEach((_, i) => {
      const [a, b] = span(i);
      const facing = new Set<string>();
      let tilted = 0;
      for (let v = a; v < b; v += 3) {
        const nx = built.normal[v * 3] as number;
        const ny = built.normal[v * 3 + 1] as number;
        const nz = built.normal[v * 3 + 2] as number;
        // flat shading: a triangle's three normals are one
        expect(built.normal[(v + 2) * 3 + 2]).toBeCloseTo(nz, 6);
        facing.add(`${Math.round(nx * 3)},${Math.round(ny * 3)},${Math.round(nz * 3)}`);
        if (nz > 0.6 && nz < 0.995) tilted++;
      }
      expect(facing.size).toBeGreaterThan(12);
      expect(tilted).toBeGreaterThan(3);
    });
  });

  it('rings each rock with sparks at its waterline', () => {
    expect(built.ring.length / 2).toBeGreaterThan(field.length * 12);
    for (const r of field) {
      let n = 0;
      for (let k = 0; k < built.ring.length; k += 2) {
        const d = Math.hypot((built.ring[k] as number) - r.x, (built.ring[k + 1] as number) - r.y);
        if (d < r.w / 2 + 0.6) n++;
      }
      expect(n).toBeGreaterThan(8);
    }
  });

  it('is the same on every visit (seeded)', () => {
    expect(nearRockMesh(nearRockField(drawn)).position).toEqual(built.position);
  });

  it('shows only at Blue hour and near it on the flights; ?bn=0 leaves it out', () => {
    expect(nearRocksInPlay({ kind: 'stop', a: 3, b: 3, t: 0 })).toBe(true);
    expect(nearRocksInPlay({ kind: 'flight', a: 2, b: 3, t: 0.8 })).toBe(true);
    expect(nearRocksInPlay({ kind: 'flight', a: 2, b: 3, t: 0.3 })).toBe(false);
    expect(nearRocksInPlay({ kind: 'flight', a: 3, b: 4, t: 0.3 })).toBe(true);
    expect(nearRocksInPlay({ kind: 'stop', a: 4, b: 4, t: 0 })).toBe(false);
    expect(nearRocksOn('?bn=0')).toBe(false);
    expect(nearRocksOn('')).toBe(false); // s36 brutal review: off by default
    expect(nearRocksOn('?bn=1')).toBe(true);
  });
});
