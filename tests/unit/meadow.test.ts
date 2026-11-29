import { describe, expect, it } from 'vitest';
import {
  buttercupClump,
  daisyClump,
  farOf,
  flowerClump,
  plantWeight,
  poppyClump,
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
    expect(tallTuft().pos.length / 9).toBeLessThanOrEqual(30);
    // s41: the 16 blades narrower instead of more of them (26 cost ~0.5 ms at Sunset on low)
    expect(shortTuft().pos.length / 9).toBeLessThanOrEqual(16);
    // s16: 58, five-sided heads (the four-sided ones read as diamonds up close); s33: 67, four round heads of 15
    // s34: + a lower half per head (a dome on a stalk read as a mushroom cap): 87
    expect(flowerClump().pos.length / 9).toBeLessThanOrEqual(90);
    for (const shape of [daisyClump(), buttercupClump(), poppyClump()])
      expect(shape.pos.length / 9).toBeLessThanOrEqual(70);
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
