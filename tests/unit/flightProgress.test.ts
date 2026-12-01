import { describe, expect, it } from 'vitest';
import { flightProgress, SLOW_AT } from '../../src/journey/camera';
import { smootherstep } from '../../src/shared/math';

// s43b: rides slow through a bend (SLOW_AT), the time given back over the rest of the ride
describe('flightProgress', () => {
  const key = 'bluehour>night';
  const slow = SLOW_AT[key];

  it('starts at 0, ends at 1 and never runs backward', () => {
    expect(flightProgress(key, 0)).toBeCloseTo(0, 9);
    expect(flightProgress(key, 1)).toBeCloseTo(1, 9);
    let last = 0;
    for (let i = 1; i <= 400; i++) {
      const p = flightProgress(key, i / 400);
      expect(p).toBeGreaterThanOrEqual(last);
      last = p;
    }
  });

  it('moves slower through the bend than the plain curve does', () => {
    if (!slow) throw new Error('no bend');
    const h = 0.005;
    const rate = (f: (t: number) => number) => (f(slow.at + h) - f(slow.at - h)) / (2 * h);
    expect(rate((t) => flightProgress(key, t))).toBeLessThan(rate(smootherstep) * (1 - slow.depth * 0.8));
  });

  it('is the plain curve on a ride without a bend', () => {
    for (const t of [0.1, 0.37, 0.5, 0.9]) expect(flightProgress('golden>sunset', t)).toBe(smootherstep(t));
  });
});
