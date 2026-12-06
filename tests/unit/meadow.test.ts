import { describe, expect, it } from 'vitest';
import {
  buttercupClump,
  daisyClump,
  farOf,
  flowerClump,
  plantWeight,
  poppyClump,
  routeWeight,
  shortTuft,
  tallTuft,
} from '../../src/world/meadow';

describe('the cove plants (plan M3 Task 1)', () => {
  it('shows only the stop’s own plants at a stop (their cost does not add up across the cove)', () => {
    expect(plantWeight({ kind: 'stop', a: 0, b: 0, t: 0.5 }, 0)).toBe(1);
    expect(plantWeight({ kind: 'stop', a: 0, b: 0, t: 0.5 }, 1)).toBe(0);
  });

  it('on a flight, shrinks the plants left behind late and grows those ahead early: never both gone mid-flight', () => {
    const at = (t: number) => [
      plantWeight({ kind: 'flight', a: 0, b: 1, t }, 0),
      plantWeight({ kind: 'flight', a: 0, b: 1, t }, 1),
    ];
    expect(at(0)).toEqual([1, 0]);
    expect(at(1)).toEqual([0, 1]);
    for (let t = 0; t <= 1; t += 0.05) {
      const [from, to] = at(t) as [number, number];
      expect(from + to).toBeGreaterThan(0.5);
    }
    // a third stop is never drawn on this flight
    expect(plantWeight({ kind: 'flight', a: 0, b: 1, t: 0.5 }, 2)).toBe(0);
  });

  it('keeps every shape cheap (triangles per plant)', () => {
    // s44 L2 (owner kept it): a midrib and one more joint, 9 blades of 10 (was 27); ?gf=0 is the old 27. If S2's
    // sweep finds the meadow slower, the first cut is the extra joint (54 a tuft).
    expect(tallTuft().pos.length / 9).toBeLessThanOrEqual(90);
    // s41: the 16 blades narrower instead of more of them (26 cost ~0.5 ms at Sunset on low)
    expect(shortTuft().pos.length / 9).toBeLessThanOrEqual(16);
    // s16: 58, five-sided heads (the four-sided ones read as diamonds up close); s33: 67, four round heads of 15
    // s34: + a lower half per head (a dome on a stalk read as a mushroom cap): 87
    // s44 L1 (owner kept it): six heads a clump (was four) and rounded petals of three triangles: 129
    expect(flowerClump().pos.length / 9).toBeLessThanOrEqual(130);
    // s44 L1: buttercups take the rounded petals too (83)
    for (const shape of [daisyClump(), buttercupClump(), poppyClump()])
      expect(shape.pos.length / 9).toBeLessThanOrEqual(85);
  });

  it('draws far flowers as their heads alone, at the same places and size, for a fraction of the triangles (s33)', () => {
    for (const near of [flowerClump(), daisyClump(), buttercupClump(), poppyClump()]) {
      const far = farOf(near);
      const heads = (near.heads?.length ?? 0) / 4;
      expect(heads).toBeGreaterThan(0);
      expect(far.pos.length / 9).toBe(heads * 2);
      expect(far.pos.length).toBeLessThan(near.pos.length / 4);
      for (let i = 1; i < far.pos.length; i += 3) expect(far.pos[i] as number).toBeGreaterThan(0.3);
    }
  });
});

describe("move 1's own meadow shows only in flight (s47)", () => {
  const f = (a: number, b: number, t: number) => ({ kind: 'flight' as const, a, b, t });
  it('none at any rest, so no rest pays for it or changes', () => {
    for (let a = 0; a < 9; a++) expect(routeWeight({ kind: 'stop', a, b: a, t: 0.5 })).toBe(0);
  });
  it('grows in leaving Golden, whole over the slope, gone arriving at Sunset', () => {
    expect(routeWeight(f(0, 1, 0))).toBe(0);
    expect(routeWeight(f(0, 1, 0.5))).toBe(1);
    expect(routeWeight(f(0, 1, 1))).toBe(0);
  });
  it('back while the flight on to Dusk crosses the slope, gone once past it; nowhere else', () => {
    expect(routeWeight(f(1, 2, 0.15))).toBe(1);
    expect(routeWeight(f(1, 2, 0.5))).toBe(0);
    expect(routeWeight(f(3, 4, 0.5))).toBe(0);
  });
});
