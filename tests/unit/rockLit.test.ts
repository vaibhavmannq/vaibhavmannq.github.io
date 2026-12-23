import { describe, expect, it } from 'vitest';
import { blendHours, HOURS } from '../../src/journey/hours';
import { lightValues } from '../../src/world/light';
import { LIT, litStrength, ROCK_LOOKS, rockLook } from '../../src/world/rockLit';

const amb = { ambientSky: [0.3, 0.3, 0.3], ambientGround: [0.1, 0.1, 0.1] } as unknown as Parameters<
  typeof lightValues
>[1];
const at = (h: (typeof HOURS)[keyof typeof HOURS]) => lightValues(h, amb, amb, 0);

describe('the rock’s form light (?lit)', () => {
  it('is off unless asked for', () => {
    expect(LIT).toBe(false);
  });

  it('reads its strength from the address', () => {
    expect([null, '', '0', '0.6', '9', '-1', 'soft'].map(litStrength)).toEqual([0, 1, 0, 0.6, 1.5, 0, 1]);
  });

  it('gives each hour its own look at its exposure, and Night and Midnight none', () => {
    const v = at(HOURS.sunset);
    expect(rockLook(v, 'glow')[0]).toBeCloseTo(ROCK_LOOKS.sunsetLook.glow[0] / v.exposure, 6);
    for (const id of ['night', 'midnight'] as const) expect(rockLook(at(HOURS[id]), 'sky')).toEqual([0, 0, 0]);
  });

  it('lies between two hours’ looks on the way from one to the other', () => {
    const [a, b] = [at(HOURS.sunset), at(HOURS.dusk)].map((v) => rockLook(v, 'rim')[0]) as [number, number];
    const mid = rockLook(at(blendHours(HOURS.sunset, HOURS.dusk, 0.5)), 'rim')[0];
    expect(mid).toBeGreaterThan(Math.min(a, b));
    expect(mid).toBeLessThan(Math.max(a, b));
  });

  it('keeps the shaded side cooler than the lit side, at every hour', () => {
    for (const l of Object.values(ROCK_LOOKS)) expect(l.sky[2] / l.sky[0]).toBeGreaterThan(l.glow[2] / l.glow[0]);
  });
});
