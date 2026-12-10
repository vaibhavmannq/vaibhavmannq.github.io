import { describe, expect, it } from 'vitest';
import { TILT_DEAD, TILT_FRESH_MS, TILT_FULL, tiltState, tiltSteer } from '../../src/app/input';

describe('the tilt (G5)', () => {
  const reading = (gamma: number, at: number) => ({ ...tiltState(), gamma, at });

  it('takes its first reading as the baseline: holding the phone as it was steers nothing', () => {
    const t = reading(20, 1000);
    expect(tiltSteer(t, 1000)).toBeNull();
    expect(t.base).toBe(20);
  });

  it('steers by the turn from the baseline, past a dead zone, full at TILT_FULL more', () => {
    const t = reading(10, 1000);
    tiltSteer(t, 1000);
    t.gamma = 10 + TILT_DEAD - 1;
    expect(tiltSteer(t, 1000)).toBeNull();
    t.gamma = 10 + TILT_DEAD + TILT_FULL / 2;
    expect(tiltSteer(t, 1000)).toBeCloseTo(0.5);
    t.gamma = 10 - TILT_DEAD - TILT_FULL * 3;
    expect(tiltSteer(t, 1000)).toBe(-1);
  });

  it('a stale reading steers nothing (the sensor stopped)', () => {
    const t = reading(10, 1000);
    tiltSteer(t, 1000);
    t.gamma = 40;
    expect(tiltSteer(t, 1000 + TILT_FRESH_MS - 1)).not.toBeNull();
    expect(tiltSteer(t, 1000 + TILT_FRESH_MS + 1)).toBeNull();
  });

  it('a pointer moved since the last reading steers instead', () => {
    const t = reading(10, 1000);
    tiltSteer(t, 1000);
    t.gamma = 40;
    t.pointerSince = true;
    expect(tiltSteer(t, 1000)).toBeNull();
  });

  it('a denial (or no sensor) means no tilt', () => {
    const t = { ...reading(40, 1000), base: 0, denied: true };
    expect(tiltSteer(t, 1000)).toBeNull();
    expect(tiltSteer(tiltState(), 0)).toBeNull();
  });
});
