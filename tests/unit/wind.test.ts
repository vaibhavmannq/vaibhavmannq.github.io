import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeClear, keysHash } from '../../src/journey/clear';
import { nearest, obstaclesFrom } from '../../src/journey/clearance';
import { buildTable, createFlight, type Key } from '../../src/journey/flight';
import { flightKeys, lightFlow, uOfAt } from '../../src/journey/flightPath';
import { STOPS } from '../../src/journey/stops';
import { buildTrack } from '../../src/journey/timeline';
import {
  cruiseAt,
  springStep,
  taperWidths,
  WIND_DEFAULTS,
  windState,
  windStep,
  windWeight,
} from '../../src/journey/wind';
import { loadWorldHeights, loadWorldObstacles } from '../../tools/journey/obstacles';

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

describe("the wind's corridor (spec 2026-12-10 §2.2)", () => {
  const o = WIND_DEFAULTS;
  it('the taper rule: walking back from a narrow place the width grows by at most latMax / cruise per metre', () => {
    const w = taperWidths([60, 60, 60, 60, 6], [100, 100, 100, 100, 100], 10, o);
    expect(w[4]).toBe(6);
    expect(w[3]).toBeCloseTo(6 + (o.latMax / 100) * 10);
    expect(w[0]).toBeCloseTo(6 + (o.latMax / 100) * 40);
    // widening is free
    expect(taperWidths([6, 60], [100, 100], 10, o)).toEqual([6, 60]);
  });

  it("holds on the route's own table: no sample narrows faster than the cruise allows", () => {
    const track = buildTrack(STOPS);
    const t = buildTable(flightKeys(), loadWorldHeights(), (at) => uOfAt(track, at), 0.5, lightFlow(track));
    expect(t.width.length).toBe(t.pos.length);
    for (let i = 0; i < t.width.length - 1; i++) {
      const narrowing = ((t.width[i] as number) - (t.width[i + 1] as number)) / t.step;
      expect(narrowing).toBeLessThanOrEqual(o.latMax / cruiseAt(o, t.v[i] as number) + 1e-9);
    }
  });

  it('a full swing, gusting, through a sharp narrowing: the camera is led in, never outside the corridor', () => {
    // 600 m straight, 60 m either side, then 6 m from 400 m on (the taper starts the narrowing well before)
    const keys: Key[] = [
      { x: 0, y: 0, agl: 2, v: 4, at: '', rest: { yaw: 0, pitch: 0, lens: 24 } },
      { x: 0, y: 150, agl: 2, v: 60, at: '', w: 60 },
      { x: 0, y: 380, agl: 2, v: 60, at: '', w: 60 },
      { x: 0, y: 400, agl: 2, v: 60, at: '', w: 6 },
      { x: 0, y: 520, agl: 2, v: 60, at: '', w: 6 },
      { x: 0, y: 700, agl: 2, v: 4, at: '', rest: { yaw: 0, pitch: 0, lens: 24 } },
    ];
    const t = buildTable(
      keys,
      () => -5,
      () => 0,
    );
    for (const gust of [false, true]) {
      const f = createFlight(t, { wind: { opts: o, ground: () => -5 } });
      f.goOn();
      const dt = 1 / 60;
      let lastX = 0;
      let worst = 0;
      let fastest = 0;
      for (let k = 0; k < 60 * 60; k++) {
        // the pointer flicks from one edge to the other every 1.5 s
        const ix = Math.floor(k / 90) % 2 ? 1 : -1;
        const fr = f.step(dt, [ix, 0], gust, 16 / 9, k * dt);
        if (fr.phase === 'resting') break;
        const width = t.width[Math.round(fr.s / t.step)] as number;
        if (fr.wind) worst = Math.max(worst, Math.abs(fr.wind.d) - width);
        // the wind's offset slides no faster than latMax, narrowing or not
        if (k > 0 && fr.wind) fastest = Math.max(fastest, Math.abs(fr.wind.d - lastX) / dt);
        lastX = fr.wind?.d ?? 0;
      }
      expect(worst).toBeLessThanOrEqual(0);
      expect(fastest).toBeLessThanOrEqual(o.latMax * 1.01);
      expect(fastest).toBeGreaterThan(o.latMax * 0.5);
    }
  });

  it('random steering over the whole route (all four moves) keeps clear of the ground and lands on every rest', () => {
    const heightAt = loadWorldHeights();
    const track = buildTrack(STOPS);
    const t = buildTable(flightKeys(), heightAt, (at) => uOfAt(track, at), 0.5, lightFlow(track));
    let seed = 11;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed / 2147483647) * 2 - 1;
    };
    const dt = 1 / 30;
    let worst = Number.POSITIVE_INFINITY;
    let where = '';
    let worstHeld = Number.POSITIVE_INFINITY;
    let whereHeld = '';
    for (let run = 0; run < 6; run++) {
      const f = createFlight(t, { wind: { opts: o, ground: heightAt } });
      for (let m = 0; m < t.rests.length - 1; m++) {
        f.goOn();
        let input: [number, number] = [rnd(), rnd()];
        let gust = false;
        let fr = f.step(0, input, gust, 16 / 9, 0);
        for (let k = 0; k < 120 / dt && fr.phase !== 'resting'; k++) {
          if (rnd() > 0.95) input = [Math.sign(rnd()), rnd()];
          if (rnd() > 0.97) gust = !gust;
          fr = f.step(dt, input, gust, 16 / 9, k * dt);
          // three.js (x, y up, z = −north) → coast
          const [x, z, ny] = fr.pose.position;
          const above = z - Math.max(0, heightAt(x, -ny));
          const at = `move ${m + 1} s ${fr.s.toFixed(0)} w ${fr.wind?.w.toFixed(2)}`;
          if (above < worst) [worst, where] = [above, at];
          if ((fr.wind?.w ?? 0) > 0.5 && above < worstHeld) [worstHeld, whereHeld] = [above, at];
        }
        expect(fr.phase, `move ${m + 1} lands`).toBe('resting');
        expect(f.rest).toBe(m + 1);
      }
    }
    // where the wind holds the camera, its clearance; near a rest the rails' own floor (0.45 m, less the rests'
    // parallax dip of 0.4: Golden's approved camera is 0.7 m over the sand)
    expect(worstHeld, whereHeld).toBeGreaterThanOrEqual(o.clear - 1e-6);
    expect(worst, where).toBeGreaterThan(0);
  });
});

describe("the wind's clearance over solid things (spec 2026-12-10 §2.4, T6)", () => {
  const o = WIND_DEFAULTS;
  const b = readFileSync('public/world/journey/clear.bin');
  const clear = decodeClear(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));

  it('the bake is for these keys (else: npm run journey), and small', () => {
    expect(clear).not.toBeNull();
    expect(clear?.hash).toBe(keysHash(flightKeys()));
    expect(b.byteLength).toBeLessThan(50 * 1024);
  });

  it('50 random runs over all four moves keep 2.5 m from every solid thing where the wind holds the camera', () => {
    const heightAt = loadWorldHeights();
    const obs = obstaclesFrom(loadWorldObstacles());
    const track = buildTrack(STOPS);
    const t = buildTable(flightKeys(), heightAt, (at) => uOfAt(track, at), 0.5, lightFlow(track));
    let seed = 23;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed / 2147483647) * 2 - 1;
    };
    const dt = 1 / 30;
    const hits: string[] = [];
    for (let run = 0; run < 50; run++) {
      const f = createFlight(t, {
        wind: { opts: o, ground: heightAt, obstacle: (s, d) => clear?.top(s, d) ?? Number.NEGATIVE_INFINITY },
      });
      for (let m = 0; m < t.rests.length - 1; m++) {
        f.goOn();
        let input: [number, number] = [rnd(), rnd()];
        let fr = f.step(0, input, false, 16 / 9, 0);
        for (let k = 0; k < 120 / dt && fr.phase !== 'resting'; k++) {
          if (rnd() > 0.95) input = [Math.sign(rnd()), rnd()];
          fr = f.step(dt, input, rnd() > 0.7, 16 / 9, k * dt);
          // the rails' own bar near a rest (1.5 m; a rest's last metres are its approved camera's, flightPath.test)
          const w = fr.wind?.w ?? 0;
          if (t.rests.some((r) => Math.abs(fr.s - r) < 6)) continue;
          const [x, z, ny] = fr.pose.position;
          const bar = w > 0.5 ? o.clear : 1.5;
          const near = nearest(obs, [x, -ny, z], bar);
          if (near < bar - 1e-6)
            hits.push(`move ${m + 1} s ${fr.s.toFixed(0)} w ${w.toFixed(2)}: ${near.toFixed(2)} m`);
        }
      }
    }
    expect(hits.slice(0, 5)).toEqual([]);
  }, 120000);
});
