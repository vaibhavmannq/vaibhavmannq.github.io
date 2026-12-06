import { describe, expect, it } from 'vitest';
import { cloudDensity, shellOpacity } from '../../src/world/cloudFog';

describe('the fog of a pass', () => {
  it('is no fog when clear and hides 95 % at 40 m when whole (exp² fog)', () => {
    expect(cloudDensity(0)).toBe(0);
    const d = cloudDensity(1);
    expect(1 - Math.exp(-((d * 40) ** 2))).toBeGreaterThan(0.94);
    expect(1 - Math.exp(-((d * 40) ** 2))).toBeLessThan(0.96);
  });
  it('thickens without ever thinning as the amount rises', () => {
    let lastD = -1;
    let lastO = -1;
    for (let a = 0; a <= 1.0001; a += 0.01) {
      expect(cloudDensity(a)).toBeGreaterThanOrEqual(lastD);
      expect(shellOpacity(a)).toBeGreaterThanOrEqual(lastO);
      lastD = cloudDensity(a);
      lastO = shellOpacity(a);
    }
  });
  it('keeps the sky until the cloud is real, then covers it almost wholly', () => {
    expect(shellOpacity(0)).toBe(0);
    expect(shellOpacity(0.15)).toBe(0);
    expect(shellOpacity(1)).toBeCloseTo(0.97, 6);
    expect(shellOpacity(2)).toBeCloseTo(0.97, 6);
  });
});
