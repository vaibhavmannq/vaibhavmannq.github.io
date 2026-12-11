import { describe, expect, it } from 'vitest';
import { windClipped } from '../../src/world/caps';

// s63 T8 (owner: the arch's bushes gave Blue hour its own touch; s62 had them off): the s51 crest, clipped by the wind
describe("the arch's scrub crest (s63 T8)", () => {
  it('lower by the wind, the same spread and place', () => {
    const caps = Float32Array.from([3, 1, 2, 20, 2, 2, 2, 0.1, 0, 1, 3, 4, 5, 24, 3, 3, 2.5, 0, 0.1, 2]);
    const c = windClipped(caps);
    expect(c.length).toBe(caps.length);
    for (let i = 0; i < c.length; i += 10) {
      expect(c[i + 6]).toBeCloseTo((caps[i + 6] as number) * 0.7, 5);
      for (const k of [0, 1, 2, 3, 4, 5, 7, 8, 9]) expect(c[i + k]).toBe(caps[i + k]);
    }
  });
});
