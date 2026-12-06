import { describe, expect, it } from 'vitest';
import { clearanceHits, obstaclesFrom } from '../../src/journey/clearance';
import { buildTable } from '../../src/journey/flight';
import { FLIGHT_PATH, flightKeys, uOfAt } from '../../src/journey/flightPath';
import { SHOTS } from '../../src/journey/shots';
import { STOPS } from '../../src/journey/stops';
import { buildTrack } from '../../src/journey/timeline';
import { loadWorldHeights, loadWorldObstacles } from '../../tools/journey/obstacles';

const ORDER = [
  'beach',
  'meadow',
  'headland',
  'dive',
  'pass1',
  'arch',
  'pass2',
  'lagoon',
  'pass3',
  'ridge',
  'pass4',
  'beach2',
  'rise',
];
const track = buildTrack(STOPS);
const keys = flightKeys();

describe('the whole route', () => {
  it('has every segment once, in order', () => {
    expect(FLIGHT_PATH.map((s) => s.name)).toEqual(ORDER);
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
  it("starts on Golden's camera and passes every place", () => {
    const first = keys[0];
    expect(Math.hypot((first?.x ?? 0) - SHOTS.golden.cam[0], (first?.y ?? 0) - SHOTS.golden.cam[1])).toBeLessThan(1);
    const table = buildTable(
      keys,
      () => 0,
      () => 0,
    );
    const passes = (x: number, y: number) => table.pos.some((p) => Math.hypot(p[0] - x, p[1] - y) < 6);
    // Sunrise is an hour of light along the end, not a camera spot: its camera stands on a cliff edge reached only up a
    // rock face (s46 owner ride)
    for (const id of ['sunset', 'midnight', 'firstlight'] as const)
      expect(passes(SHOTS[id].cam[0], SHOTS[id].cam[1]), id).toBe(true);
    // Night's camera stands in a pocket against the crater's south wall: within 15 m (F1 ruling)
    expect(table.pos.some((p) => Math.hypot(p[0] - SHOTS.night.cam[0], p[1] - SHOTS.night.cam[1]) < 15)).toBe(true);
    expect(passes(-1177.4, 1218.9), "the arch's opening").toBe(true);
  });
  it('takes about 2 min 40 s at full speed (spec §2), timed along the spline as the engine flies it', () => {
    // s46 owner: the first full route rode 215 s and felt long; the spec's 2:40 is the target
    const table = buildTable(
      keys,
      () => 0,
      (at) => uOfAt(track, at),
    );
    const t = table.v.reduce((sum, v) => sum + table.step / Math.max(1, v), 0);
    expect(t).toBeGreaterThan(140);
    expect(t).toBeLessThan(180);
  });
  it('clears the ground and every mesh', () => {
    const heightAt = loadWorldHeights();
    const table = buildTable(keys, heightAt, (at) => uOfAt(track, at));
    const hits = clearanceHits(table, obstaclesFrom(loadWorldObstacles()), heightAt);
    expect(hits.slice(0, 5)).toEqual([]);
  });
});
