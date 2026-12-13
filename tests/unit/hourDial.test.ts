import { describe, expect, it } from 'vitest';
import {
  dialFor,
  drag,
  driftEnded,
  driftFrom,
  goHome,
  HOUR_RANGES,
  hasDial,
  isHome,
  keyStep,
  OWN_HOUR,
  offersHour,
  openAt,
  release,
  setReady,
  startDrift,
  stepDial,
  stepDrift,
} from '../../src/journey/hourDial';

/** run the dial's frames at 60 fps for `s` seconds */
const run = (d: ReturnType<typeof dialFor>, s: number) => {
  let x = d;
  for (let i = 0; i < Math.round(s * 60); i++) x = stepDial(x, 1 / 60);
  return x;
};
const ready = (rest: number) => {
  const r = HOUR_RANGES[rest];
  if (!r) throw new Error('no range');
  return setReady(dialFor(rest), r.lo, r.hi);
};

// s64, Stage 3 spec §4.2-4.5, §4.9, T6: the hour in the visitor's hand, as pure data
describe('the hour dial', () => {
  it("starts at the rest's own hour, which lies in its range", () => {
    for (let r = 0; r < OWN_HOUR.length; r++) {
      const d = dialFor(r);
      expect(d.h).toBe(OWN_HOUR[r]);
      const range = HOUR_RANGES[r];
      expect(range && range.lo <= d.h && d.h <= range.hi).toBe(true);
      expect(isHome(d)).toBe(true);
    }
  });

  it('offers no dial under three hours (owner, Q2)', () => {
    for (let r = 0; r < OWN_HOUR.length; r++) {
      const range = HOUR_RANGES[r];
      if (range) expect(hasDial(r)).toBe(range.hi - range.lo >= 2);
    }
    expect(hasDial(4)).toBe(true); // the inlet: before dawn to sunrise (D105)
  });

  it('clamps a drag to the range', () => {
    const d = run(drag(ready(0), 7.5), 0.1);
    expect(d.h).toBe(HOUR_RANGES[0]?.hi);
    expect(run(drag(ready(0), -2), 0.1).h).toBe(0);
  });

  it('clamps a drag to the ready edge, and lets it further once more hours are ready', () => {
    const d = setReady(dialFor(2), 3, 3); // only blue hour's own sky in so far
    expect(run(drag(d, 1), 0.1).h).toBe(3);
    const more = setReady(d, 2, 3);
    expect(run(drag(more, 1), 0.1).h).toBe(2);
  });

  it('readiness never goes past the range, and always holds the own hour', () => {
    const d = setReady(dialFor(0), -4, 12);
    expect([d.readyLo, d.readyHi]).toEqual([HOUR_RANGES[0]?.lo, HOUR_RANGES[0]?.hi]);
    const e = setReady(dialFor(3), 6, 7); // a span that misses night: night is still offered
    expect(e.readyLo).toBeLessThanOrEqual(4);
    expect(e.readyHi).toBeGreaterThanOrEqual(4);
  });

  it('follows the finger exactly while dragging (the frame applies the latest wanted hour)', () => {
    let d = ready(0);
    d = stepDial(drag(d, 1.3), 1 / 60);
    expect(d.h).toBeCloseTo(1.3, 9);
    d = stepDial(drag(d, 1.4), 1 / 60);
    expect(d.h).toBeCloseTo(1.4, 9);
  });

  it('release a: stays where let go', () => {
    const d = run(release(run(drag(ready(0), 1.4), 0.2), 'stay'), 1);
    expect(d.h).toBeCloseTo(1.4, 6);
  });

  it('release b: eases to the nearest named hour in about 0.6 s, without passing it', () => {
    let d = release(run(drag(ready(0), 1.4), 0.2), 'nearest');
    let max = 0;
    for (let i = 0; i < 36; i++) {
      d = stepDial(d, 1 / 60);
      max = Math.max(max, d.h);
    }
    expect(Math.abs(d.h - 1)).toBeLessThan(0.01);
    expect(max).toBeLessThanOrEqual(1.4 + 1e-9);
    expect(run(d, 1).h).toBeCloseTo(1, 4);
  });

  it('release c: a flick carries on and settles on a named hour; a still release settles on the nearest', () => {
    let d = ready(0);
    for (let i = 0; i < 6; i++) d = stepDial(drag(d, 0.6 + i * 0.05), 1 / 60); // ~3 hours a second
    const flung = run(release(d, 'flick'), 2);
    expect(flung.h).toBe(Math.round(flung.h));
    expect(flung.h).toBeGreaterThan(1);
    const still = run(release(run(drag(ready(0), 1.4), 0.5), 'flick'), 2);
    expect(still.h).toBeCloseTo(1, 4);
  });

  it('a flick never settles outside the range', () => {
    let d = ready(0);
    for (let i = 0; i < 6; i++) d = stepDial(drag(d, 2 + i * 0.2), 1 / 60); // fast, toward the top
    expect(run(release(d, 'flick'), 3).h).toBeCloseTo(HOUR_RANGES[0]?.hi ?? 0, 4);
  });

  it('eases home within 1 s, smoothly; reduced motion jumps', () => {
    let d = run(release(run(drag(ready(0), 3), 0.2), 'stay'), 0.2);
    d = goHome(d, false);
    let prev = d.h;
    let maxStep = 0;
    for (let i = 0; i < 60; i++) {
      d = stepDial(d, 1 / 60);
      maxStep = Math.max(maxStep, Math.abs(d.h - prev));
      prev = d.h;
    }
    expect(isHome(d)).toBe(true);
    expect(maxStep).toBeLessThan(0.25); // no jump: 3 hours over many frames
    const jumped = goHome(run(drag(ready(0), 3), 0.1), true);
    expect(jumped.h).toBe(0);
    expect(isHome(jumped)).toBe(true);
  });

  it('a drag during the ease home takes the hour back', () => {
    const d = stepDial(drag(goHome(run(drag(ready(0), 3), 0.1), false), 2.5), 1 / 60);
    expect(d.h).toBeCloseTo(2.5, 9);
    expect(d.mode).toBe('drag');
  });

  it('Shift + arrows step one named hour, from the hour being reached, within the ready range', () => {
    let d = ready(0);
    d = keyStep(d, 1);
    expect(d.target).toBe(1);
    d = keyStep(d, 1); // pressed again before arriving: from the target, not from the hour shown
    expect(d.target).toBe(2);
    d = run(d, 2);
    expect(d.h).toBeCloseTo(2, 4);
    d = keyStep(keyStep(d, 1), 1);
    expect(d.target).toBe(HOUR_RANGES[0]?.hi);
    const between = run(release(run(drag(ready(0), 1.4), 0.1), 'stay'), 0.1);
    expect(keyStep(between, 1).target).toBe(2);
    expect(keyStep(between, -1).target).toBe(1);
  });

  it('is home only when the hour is back at the own hour and still', () => {
    expect(isHome(run(drag(ready(0), 0.5), 0.1))).toBe(false);
    expect(isHome(run(release(run(drag(ready(0), 0.3), 0.1), 'nearest'), 2))).toBe(true);
  });

  it('takes any frame time without blowing up (a 2 s stall after a tab switch)', () => {
    const d = stepDial(release(run(drag(ready(0), 1.4), 0.1), 'nearest'), 2);
    expect(d.h).toBeCloseTo(1, 4);
    expect(Number.isFinite(d.v)).toBe(true);
  });
});

describe('the hour dial settles', () => {
  it('a key step is still (settled, exactly on the hour) within 0.8 s', () => {
    let d = keyStep(ready(0), 1);
    for (let i = 0; i < 48; i++) d = stepDial(d, 1 / 60);
    expect(d.mode).toBe('rest');
    expect(d.h).toBe(1);
  });
});

describe('stay: the hour drifts (T13, §4.7)', () => {
  const drift = (d: ReturnType<typeof dialFor>, s: number, end: 'veil' | 'bounce' | 'hold') => {
    let x = d;
    for (let i = 0; i < Math.round(s * 60); i++) x = stepDrift(x, 1 / 60, end);
    return x;
  };
  const all = () => setReady(dialFor(0), 0, 3); // the beach, 0-3, all ready, at its own hour 0

  it('moves on at its pace and stays inside the ready range', () => {
    const d = drift(startDrift(all(), 0.1, 'veil'), 5, 'veil');
    expect(d.h).toBeCloseTo(0.5, 3);
    expect(d.mode).toBe('drift');
    const partly = drift(startDrift(setReady(dialFor(0), 0, 1), 0.1, 'bounce'), 30, 'bounce');
    expect(partly.h).toBeLessThanOrEqual(1);
  });

  it('at the end: veil and hold stop there, bounce runs back', () => {
    const v = drift(startDrift(all(), 0.5, 'veil'), 7, 'veil');
    expect(v.h).toBe(3);
    expect(driftEnded(v)).toBe(true);
    const h = drift(startDrift(all(), 0.5, 'hold'), 7, 'hold');
    expect(h.h).toBe(3);
    expect(driftEnded(h)).toBe(true);
    const b = drift(startDrift(all(), 0.5, 'bounce'), 7, 'bounce');
    expect(b.h).toBeCloseTo(2.5, 1);
    expect(b.v).toBeLessThan(0);
  });

  it('after the veil it starts again from the range start', () => {
    const v = driftFrom(drift(startDrift(all(), 0.5, 'veil'), 7, 'veil'), 0, 0.5);
    expect(v.h).toBe(0);
    expect(drift(v, 1, 'veil').h).toBeCloseTo(0.5, 3);
  });

  it('begun at the range end: veil waits for the veil, the others run back', () => {
    const atEnd = { ...all(), h: 3, target: 3 };
    expect(driftEnded(startDrift(atEnd, 0.5, 'veil'))).toBe(true);
    expect(startDrift(atEnd, 0.5, 'bounce').v).toBeLessThan(0);
  });

  it('a drag or the flight leaving ends the drift', () => {
    const d = startDrift(all(), 0.5, 'veil');
    expect(drag(d, 2).mode).toBe('drag');
    expect(goHome(drift(d, 1, 'veil'), false).mode).toBe('home');
  });
});

describe("a link's hour (s66, the postcard)", () => {
  it('is offered only inside the range', () => {
    expect(offersHour(0, 3)).toBe(true);
    expect(offersHour(0, 4)).toBe(false);
    expect(offersHour(0, 4, true)).toBe(true);
    expect(offersHour(-1, 0)).toBe(false);
  });
  it('waits until every hour between the own one and it is ready', () => {
    const d = dialFor(0);
    expect(openAt(d, 3)).toBeNull();
    expect(openAt(setReady(d, 0, 2), 3)).toBeNull();
    const open = openAt(setReady(d, 0, 3), 3);
    expect(open).toMatchObject({ h: 3, target: 3, mode: 'rest' });
  });
  it('opens back from the own hour too', () => {
    expect(openAt(setReady(dialFor(3), 2, 4), 1.5)).toBeNull();
    expect(openAt(setReady(dialFor(3), 1, 4), 1.5)?.h).toBe(1.5);
  });
});
