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
  it('moves of 10–27 s, the last shorter than before (19.8 s), under 85 s in all', () => {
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
    // move 3 (s47 round 4): 24.3 → 25.5 s, the arch loop widened so it no longer whips round (a faster arch won 1.3 s
    // back); under 25 again needs a tighter loop, the owner's call (smooth or short)
    expect(secs[2]).toBeLessThan(26);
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
  // owner, s47 round 4: "check these kinds of stuff across the entire run" (sudden stops, bumps): the camera never
  // climbs or drops harder than ~6 g, turns faster than 60°/s, or banks faster than 45°/s (tools/journey/smooth_report)
  it('flies smoothly: height, turn and bank rates bounded, flown at 60 fps', () => {
    const f = createFlight(table);
    const dt = 1 / 60;
    let az = 0;
    let yaw = 0;
    let roll = 0;
    const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
    for (let m = 0; m < table.rests.length - 1; m++) {
      f.goOn();
      // every moving frame, then derivatives over 2-frame steps as smooth_report does (the table is linear between
      // half-metre samples: single frames see its kinks, not the flight)
      const fr: { z: number; yaw: number; roll: number }[] = [];
      let p = f.step(0, [0, 0], false, 16 / 9, 0);
      let t = 0;
      while (p.phase !== 'resting' && t < 120) {
        p = f.step(dt, [0, 0], false, 16 / 9, t);
        if (p.phase === 'moving') fr.push({ z: p.pose.position[1], yaw: p.pose.yaw, roll: p.pose.roll ?? 0 });
        t += dt;
      }
      for (let i = 2; i < fr.length - 2; i++) {
        const [a, b, c] = [fr[i - 2], fr[i], fr[i + 2]] as { z: number; yaw: number; roll: number }[];
        az = Math.max(az, Math.abs(c.z - 2 * b.z + a.z) / (2 * dt) ** 2);
        yaw = Math.max(yaw, Math.abs(wrap(c.yaw - a.yaw)) / (4 * dt));
        roll = Math.max(roll, Math.abs(c.roll - a.roll) / (4 * dt));
      }
    }
    console.log('worst height accel', az.toFixed(1), 'm/s², turn', yaw.toFixed(1), '°/s, bank', roll.toFixed(1), '°/s');
    expect(az).toBeLessThan(60);
    expect(yaw).toBeLessThan(60);
    expect(roll).toBeLessThan(45);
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

// s63 (owner: the ride as in the s51 video, no wind): the route carries no wind corridor, and the flight takes no wind
describe('s63: the ride without the wind', () => {
  it('no key on the route carries a wind corridor', () => {
    for (const seg of FLIGHT_PATH) for (const k of seg.keys) expect('w' in k, `${seg.name} ${k.at ?? ''}`).toBe(false);
  });
  it("the wind's modules are gone", () => {
    const src = import.meta.glob('../../src/**/*.ts');
    for (const gone of ['journey/wind.ts', 'journey/windTrack.ts', 'journey/clear.ts', 'world/windField.ts'])
      expect(
        Object.keys(src).some((k) => k.endsWith(`src/${gone}`)),
        gone,
      ).toBe(false);
  });
});
