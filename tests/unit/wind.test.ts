import { describe, expect, it } from 'vitest';
import { cruiseAt, springStep, WIND_DEFAULTS, windState, windStep, windWeight } from '../../src/journey/wind';

describe('the wind (Stage 0 prototype)', () => {
  it('drifts, never darts: a full swing of the pointer never slides the camera faster than latMax', () => {
    const o = WIND_DEFAULTS;
    const st = windState(o);
    const ground = () => -5;
    let maxLat = 0;
    let lastX = 0;
    const dt = 1 / 60;
    for (let k = 0; k < 600; k++) {
      // the pointer flicks from one edge to the other every 1.5 s
      const ix = Math.floor(k / 90) % 2 ? 1 : -1;
      const step = windStep(st, o, dt, [ix, 0], false, { pos: [k, 0, 8], dir: [1, 0] }, 500, 500, 15, ground);
      if (k > 0) maxLat = Math.max(maxLat, Math.abs(step.pos[1] - lastX) / dt);
      lastX = step.pos[1];
    }
    expect(maxLat).toBeLessThanOrEqual(o.latMax + 1e-6);
    expect(maxLat).toBeGreaterThan(o.latMax * 0.5);
  });

  it("cruises at the route's pace, slow near a place and fast over open water, within vMin..vOpen", () => {
    const o = WIND_DEFAULTS;
    expect(cruiseAt(o, 0)).toBe(o.vMin);
    expect(cruiseAt(o, (o.vMin * 0.5) / o.kRail)).toBe(o.vMin);
    expect(cruiseAt(o, 100)).toBeCloseTo(100 * o.kRail);
    expect(cruiseAt(o, (o.vOpen * 2) / o.kRail)).toBe(o.vOpen);
  });

  it('a gust is never slower than the cruise, even where the cruise passes vGust', () => {
    const o = { ...WIND_DEFAULTS, vOpen: 220, kRail: 1, vGust: 110 };
    const st = windState(o);
    st.v = 200;
    const step = windStep(
      st,
      o,
      1 / 60,
      [0, 0],
      true,
      { pos: [0, 0, 8], dir: [1, 0], v: 200 },
      500,
      500,
      200,
      () => -5,
    );
    expect(step.v).toBeGreaterThan(200);
  });

  it('a short move keeps some steering: the ease is at most easeShare of its length at each end', () => {
    // move 1 is 178 m: with a 180 m ease and no share the wind would never hold it whole
    expect(windWeight(89, 89, 180, 0.4)).toBeGreaterThan(0.99);
    expect(windWeight(89, 89, 180)).toBeLessThan(0.5);
  });

  it('the spring settles to within 2 % in about 0.6 s and does not overshoot', () => {
    let x = 0;
    let v = 0;
    let max = 0;
    for (let t = 0; t < 0.6; t += 1 / 60) {
      [x, v] = springStep(x, v, 1, 0.6, 1 / 60);
      max = Math.max(max, x);
    }
    expect(x).toBeGreaterThan(0.97);
    expect(max).toBeLessThanOrEqual(1.0001);
  });

  it('is exact at both rests and whole in the middle of a move', () => {
    expect(windWeight(0, 200, 60)).toBe(0);
    expect(windWeight(200, 0, 60)).toBe(0);
    expect(windWeight(100, 100, 60)).toBe(1);
  });

  it('random steering over a bumpy ground never comes closer than the clearance, and lands on the path', () => {
    const o = WIND_DEFAULTS;
    // rolling hills up to 30 m, a 6 m bump every 25 m, sea below 0
    const ground = (x: number, y: number) => 30 * Math.sin(x / 70) * Math.cos(y / 55) + 6 * Math.sin(x / 4) ** 8;
    const len = 600;
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed / 2147483647) * 2 - 1;
    };
    for (let run = 0; run < 20; run++) {
      const st = windState(o);
      let s = 0;
      let input: [number, number] = [rnd(), rnd()];
      let last = { pos: [0, 0, 0], w: 0 };
      const dt = 1 / 30;
      while (s < len) {
        if (rnd() > 0.9) input = [rnd(), rnd()];
        const pathZ = Math.max(0, ground(s, 0)) + 20;
        const step = windStep(
          st,
          o,
          dt,
          input,
          rnd() > 0.5,
          { pos: [s, 0, pathZ], dir: [1, 0] },
          s,
          len - s,
          st.v,
          ground,
        );
        const above = step.pos[2] - Math.max(0, ground(step.pos[0], step.pos[1]));
        expect(above).toBeGreaterThanOrEqual(o.clear - 1e-6);
        expect(step.v).toBeGreaterThanOrEqual(o.vMin - 1e-6);
        expect(step.v).toBeLessThanOrEqual(o.vMax + 1e-6);
        last = step;
        s += step.v * dt;
      }
      // the last frame is within a few cm of the path's own point
      expect(Math.abs(last.pos[1])).toBeLessThan(0.05);
    }
  });
});
