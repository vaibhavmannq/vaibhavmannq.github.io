import { describe, expect, it } from 'vitest';
import { nightWeight } from '../../src/overlay/nightCursor';

// plan M8 Task 8 (owner-sites: Originkit "Aura Cursor"): the glow belongs to Blue hour only (s50, owner).
describe('nightWeight', () => {
  const at = (a: number, b: number, hourWeight: number) => ({ a, b, hourWeight });
  it('is 1 at Blue hour and 0 at every other stop', () => {
    for (const i of [3]) expect(nightWeight(at(i, i, 0))).toBe(1);
    for (const i of [0, 1, 2, 4, 5, 6, 7, 8]) expect(nightWeight(at(i, i, 0))).toBe(0);
  });
  it('follows the light in a flight into and out of Blue hour', () => {
    expect(nightWeight(at(2, 3, 0.25))).toBeCloseTo(0.25);
    expect(nightWeight(at(3, 4, 0.75))).toBeCloseTo(0.25);
  });
});
