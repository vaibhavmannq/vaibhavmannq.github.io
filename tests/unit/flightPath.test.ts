import { describe, expect, it } from 'vitest';
import { clearanceHits, obstaclesFrom } from '../../src/journey/clearance';
import { ACCEL, buildTable, createFlight } from '../../src/journey/flight';
import { FLIGHT_PATH, flightKeys, lightFlow, uOfAt } from '../../src/journey/flightPath';
import { SHOTS } from '../../src/journey/shots';
import { STOPS } from '../../src/journey/stops';
import { buildTrack } from '../../src/journey/timeline';
import { loadWorldHeights, loadWorldObstacles } from '../../tools/journey/obstacles';

const ORDER = ['cove', 'ribbon', 'pass1', 'flats', 'arch', 'pass2', 'lagoon', 'falls', 'pass3', 'inlet'];
const track = buildTrack(STOPS);
const keys = flightKeys();
const heightAt = loadWorldHeights();
const table = buildTable(keys, heightAt, (at) => uOfAt(track, at), 0.5, lightFlow(track));

/** seconds each move takes, flown by the engine, Go on pressed at each rest at once */
function moveSeconds(): number[] {
  const f = createFlight(table);
  const out: number[] = [];
  const dt = 1 / 30;
  for (let m = 0; m < table.rests.length - 1; m++) {
    f.goOn();
    let t = 0;
    let p = f.step(0, [0, 0], false, 16 / 9, 0);
    while (p.phase !== 'resting' && t < 120) {
      p = f.step(dt, [0, 0], false, 16 / 9, t);
      t += dt;
    }
    out.push(t);
  }
  return out;
}

describe('the four scenes', () => {
  it('has every segment once, in order, three of them long crossings', () => {
    expect(FLIGHT_PATH.map((s) => s.name)).toEqual(ORDER);
    expect(FLIGHT_PATH.filter((s) => s.crossing).map((s) => s.name)).toEqual(['pass1', 'pass2', 'pass3']);
  });
  it('lays the light forward only', () => {
    let last = Number.NEGATIVE_INFINITY;
    for (const k of keys) {
      const u = uOfAt(track, k.at);
      expect(Number.isFinite(u), k.at).toBe(true);
      expect(u, k.at).toBeGreaterThanOrEqual(last);
      last = u;
    }
  });
  it('rests five times, on the cameras of Golden, Sunset, Blue hour, Night and First light', () => {
    const rests = keys.filter((k) => k.rest);
    expect(rests).toHaveLength(5);
    const ids = ['golden', 'sunset', 'bluehour', 'night', 'firstlight'] as const;
    rests.forEach((k, i) => {
      const cam = SHOTS[ids[i] as (typeof ids)[number]].cam;
      expect(Math.hypot(k.x - cam[0], k.y - cam[1]), ids[i]).toBeLessThan(1);
    });
    // the light at each rest is its scene's hour; the inlet rests at sunrise
    expect(rests.map((k) => k.at)).toEqual(['golden', 'sunset', 'bluehour', 'night', 'sunrise']);
    expect(table.rests).toHaveLength(5);
  });
  it('passes through the arch', () => {
    expect(table.pos.some((p) => Math.hypot(p[0] + 1171.4, p[1] - 1218.9) < 3)).toBe(true);
  });
  // the vision guessed 10–15 s a move and 60–70 s in all; s47 round 3 (owner: "length between blue hour to waterfall
  // and then sunrise can be shorten"; no clouds, speed changes eased): these bounds keep it there
  it('moves of 10–27 s, the last two shorter than before (25.6, 19.8 s), under 85 s in all', () => {
    const secs = moveSeconds();
    console.log(
      'moves (s):',
      secs.map((s) => s.toFixed(1)).join(', '),
      'total',
      secs.reduce((a, b) => a + b).toFixed(1),
    );
    for (const s of secs) {
      expect(s).toBeGreaterThan(10);
      expect(s).toBeLessThan(27);
    }
    expect(secs[2]).toBeLessThan(25);
    expect(secs[3]).toBeLessThan(17);
    expect(secs.reduce((a, b) => a + b, 0)).toBeLessThan(85);
  });
  // owner, s47: "sudden fast then abrupt slow, no transition"
  it('never changes speed faster than ACCEL, flown at 30 fps', () => {
    const f = createFlight(table);
    const dt = 1 / 30;
    let worst = 0;
    for (let m = 0; m < table.rests.length - 1; m++) {
      f.goOn();
      let p = f.step(0, [0, 0], false, 16 / 9, 0);
      let t = 0;
      while (p.phase !== 'resting' && t < 120) {
        const q = f.step(dt, [0, 0], false, 16 / 9, t);
        if (q.phase === 'moving' && p.phase === 'moving') worst = Math.max(worst, Math.abs(q.v - p.v) / dt);
        p = q;
        t += dt;
      }
    }
    console.log('worst speed change', worst.toFixed(1), 'm/s²');
    expect(worst).toBeLessThanOrEqual(ACCEL + 1);
  });
  // owner, s47: the hours must change seamlessly; the light never holds still mid-move on a stop it passes
  it('turns the light all through each move, never holding on a stop on the way', () => {
    for (let m = 0; m < table.rests.length - 1; m++) {
      const a = Math.round((table.rests[m] as number) / table.step) + 4;
      const b = Math.round((table.rests[m + 1] as number) / table.step) - 4;
      let still = 0;
      for (let i = a + 1; i <= b; i++) still = (table.u[i] as number) === (table.u[i - 1] as number) ? still + 1 : 0;
      expect(still, `move ${m + 1}`).toBeLessThan(20);
    }
  });
  it('clears the ground and every mesh', () => {
    // a rest stands on its stop's render camera, the approved view for months (Night's among its reeds): the last 6 m
    // into a rest are its own ground
    const hits = clearanceHits(table, obstaclesFrom(loadWorldObstacles()), heightAt).filter(
      (h) => !table.rests.some((r) => Math.abs(h.s - r) < 6),
    );
    expect(hits.slice(0, 5)).toEqual([]);
  });
});
