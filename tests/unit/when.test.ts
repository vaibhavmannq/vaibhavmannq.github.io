import { describe, expect, it } from 'vitest';
import { STOP_IDS } from '../../src/journey/types';
import { byHour, hourPos, LAST_HOUR, parseHour, relativeHour, whenAt, whenOf } from '../../src/journey/when';
import { diagonal } from './diagonal';

// s62, Stage 3 spec §4.1-4.2: the hour split from the place
describe('when the frame is', () => {
  it("is the state's own hour on every frame of the journey (the diagonal)", () => {
    for (const s of diagonal()) {
      const w = whenOf(s);
      expect([w.a, w.b, w.hourWeight, w.skyWeight, w.held]).toEqual([s.a, s.b, s.hourWeight, s.skyWeight, false]);
      expect(w.tint).toBe(s.kind === 'flight' ? s.t : 0);
    }
  });

  it('turns a continuous hour into the two named hours around it', () => {
    expect(whenAt(3)).toEqual({ a: 3, b: 3, hourWeight: 0, skyWeight: 0, tint: 0, held: true });
    expect(whenAt(3.25)).toMatchObject({ a: 3, b: 4, hourWeight: 0.25, skyWeight: 0.25 });
    expect(whenAt(LAST_HOUR)).toMatchObject({ a: LAST_HOUR, b: LAST_HOUR, hourWeight: 0 });
    expect(whenAt(-2)).toMatchObject({ a: 0, b: 0 });
    expect(whenAt(99)).toMatchObject({ a: LAST_HOUR, b: LAST_HOUR });
    expect(whenAt(Number.NaN)).toMatchObject({ a: 0, b: 0 });
    for (let h = 0; h <= LAST_HOUR; h += 0.125) expect(hourPos(whenAt(h))).toBeCloseTo(h, 12);
  });

  it('reads ?hour= as a name or a number', () => {
    expect(parseHour('bluehour')).toBe(3);
    expect(parseHour('3')).toBe(3);
    expect(parseHour('4.5')).toBe(4.5);
    expect(parseHour('sunrise')).toBe(LAST_HOUR);
    for (const bad of [null, '', 'noon', '-1', '9', 'NaN']) expect(parseHour(bad)).toBeNull();
    STOP_IDS.forEach((id, i) => {
      expect(parseHour(id)).toBe(i);
    });
  });

  it('blends a per-hour table like the light, and is exactly 1 relative to itself', () => {
    const t = { night: 1, midnight: 1 };
    expect(byHour(t, whenAt(4))).toBe(1);
    expect(byHour(t, whenAt(3.5))).toBe(0.5);
    expect(byHour(t, whenAt(0), 0.25)).toBe(0.25);
    for (const s of diagonal())
      expect(relativeHour({ golden: 0.3, night: 1, sunrise: 0.6 }, s, whenOf(s), 0.5)).toBe(1);
    expect(relativeHour(t, whenAt(4), whenAt(0))).toBe(0);
    expect(relativeHour(t, whenAt(0), whenAt(4))).toBe(1); // nothing to scale from
  });
});

// s64 (§4.2, `?hc`): the soft curve between named hours
describe('the soft hour curve', () => {
  it('keeps the named hours, rises monotonically, and lingers near each', async () => {
    const { softHour } = await import('../../src/journey/when');
    for (let k = 0; k <= 8; k++) expect(softHour(k)).toBeCloseTo(k, 12);
    let prev = -1;
    for (let h = 0; h <= 8; h += 0.01) {
      const s = softHour(h);
      expect(s).toBeGreaterThanOrEqual(prev - 1e-12);
      prev = s;
    }
    expect(softHour(1.1) - 1).toBeLessThan(0.1 * 0.5); // slow near a named hour
    expect(softHour(1.5)).toBeCloseTo(1.5, 12); // the middle stays the middle
  });
});
