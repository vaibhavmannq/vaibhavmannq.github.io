import { describe, expect, it } from 'vitest';
import { REST_STOPS } from '../../src/journey/scenes';
import { SHOTS } from '../../src/journey/shots';
import { STOP_IDS, type Vec3 } from '../../src/journey/types';
import {
  aimAt,
  asideAt,
  bendFrom,
  gazeAt,
  HELD_HOUR,
  IN_M,
  JOIN_REST,
  joinWeight,
  lensAt,
  outPose,
  rideInHour,
  rideOutHour,
  TO_ROCK_M,
} from '../../src/walk/join';
import {
  alongFor,
  eyeAt,
  fovAt,
  leanAt,
  OPENING,
  OPENING_HALF_M,
  OPENING_SQUARE_DEG,
  pitchAt,
  ROCK_HALF_THICK_M,
  SHORE_M,
  START_M,
  turn,
  yawAt,
} from '../../src/walk/path';

describe('the walk inside the whole Coast (?walk=ride)', () => {
  it('takes the arch’s place, and holds Sunset there', () => {
    expect(REST_STOPS[JOIN_REST]).toEqual(['bluehour']);
    expect(STOP_IDS[HELD_HOUR]).toBe('sunset');
    for (const own of [0, 0.4, 1]) expect(rideInHour(own)).toBe(own);
    for (const own of [1.2, 2, 3]) expect(rideInHour(own)).toBe(HELD_HOUR);
  });

  it('lets the evening fall evenly on the way out, from Sunset under the span to Night at the falls', () => {
    expect(rideOutHour(0.05)).toBe(HELD_HOUR);
    expect(rideOutHour(1)).toBe(STOP_IDS.indexOf('night'));
    for (let x = 0; x < 1; x += 0.01) {
      const d = rideOutHour(x + 0.01) - rideOutHour(x);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThan(0.045);
    }
  });

  it('is the walk’s camera at the rest and the ride’s own before it, with no step between', () => {
    expect(joinWeight(0)).toBe(1);
    expect(joinWeight(IN_M)).toBe(0);
    expect(joinWeight(Number.POSITIVE_INFINITY)).toBe(0);
    for (let m = 0; m < 100; m++) expect(Math.abs(joinWeight(m + 1) - joinWeight(m))).toBeLessThan(0.03);
  });

  it('begins beside where the ride stops, which looks straight at the opening', () => {
    const [x, y] = SHOTS.bluehour.cam;
    const start = eyeAt(START_M);
    expect(Math.hypot(start[0] - x, start[1] - y)).toBeLessThan(8);
    expect(Math.abs(Math.hypot(OPENING.x - x, OPENING.y - y) - TO_ROCK_M)).toBeLessThan(0.5);
  });

  /** the camera on the way out from `along`, `f` of the way to the opening (coast x, y) */
  const [rx, ry] = SHOTS.bluehour.cam;
  const out = (along: number, f: number): [number, number] => {
    const e = eyeAt(along);
    const k = asideAt(f, bendFrom(along));
    return [rx + (OPENING.x - rx) * f + (e[0] - rx) * k, ry + (OPENING.y - ry) * f + (e[1] - ry) * k];
  };
  const shore = Array.from({ length: 81 }, (_, i) => (i / 80) * SHORE_M);

  it('leaves from the visitor’s own feet, with the sun kept in the arch when it was found there', () => {
    for (const m of shore)
      expect(Math.hypot(out(m, 0)[0] - eyeAt(m)[0], out(m, 0)[1] - eyeAt(m)[1])).toBeLessThan(1e-6);
    const sunAz = SHOTS.sunset.sun_az;
    const found = alongFor(sunAz);
    for (const f of [0.2, 0.5, 0.8]) {
      const [x, y] = out(found, f);
      const bearing = (Math.atan2(OPENING.x - x, OPENING.y - y) * 180) / Math.PI;
      expect(Math.abs(turn(bearing, sunAz))).toBeLessThan(0.5);
    }
  });

  it('goes through the opening from anywhere on the shore, never nearer the rock than 6 m', () => {
    const a = (OPENING_SQUARE_DEG * Math.PI) / 180;
    for (const m of shore)
      for (let f = 0.7; f < 1.4; f += 0.002) {
        const [x, y] = out(m, f);
        const [dx, dy] = [x - OPENING.x, y - OPENING.y];
        const through = dx * Math.sin(a) + dy * Math.cos(a);
        const side = dx * Math.cos(a) - dy * Math.sin(a);
        if (Math.abs(through) <= ROCK_HALF_THICK_M) expect(Math.abs(side)).toBeLessThan(OPENING_HALF_M - 6);
      }
  });

  it('never kinks: the step aside and the gaze change evenly', () => {
    for (const bend of [0, 0.5, 1])
      for (const g of [(f: number) => asideAt(f, bend), gazeAt, lensAt, aimAt])
        for (let f = 0.01; f < 3; f += 0.01) {
          const turnBy = g(f + 0.01) - 2 * g(f) + g(f - 0.01);
          expect(Math.abs(turnBy)).toBeLessThan(0.004);
        }
  });

  it('leaves with the walk’s own view exactly, whatever the ride’s camera was doing where it waited', () => {
    const rode: Vec3 = [10, 1, 20];
    for (const m of shore)
      for (const aspect of [0.46, 1.78]) {
        const from: Vec3 = [13, 0.6, 26];
        const pose = { position: [...rode] as Vec3, yaw: -40, pitch: 2, fov: 50, roll: 1.25 };
        outPose(pose, 0, { along: m, from, rode, aspect });
        for (const i of [0, 1, 2]) expect(pose.position[i]).toBeCloseTo(from[i] as number, 6);
        expect(turn(pose.yaw, yawAt(m, SHOTS.sunset.sun_az, leanAt(aspect)))).toBeCloseTo(0, 6);
        expect(pose.pitch).toBeCloseTo(pitchAt(aspect), 6);
        expect(pose.fov).toBeCloseTo(fovAt(aspect), 6);
        expect(pose.roll).toBeCloseTo(0, 6);
      }
  });
});
