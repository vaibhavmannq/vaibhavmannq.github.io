/// <reference types="node" />
// The flight's maps and clearance (plan F1 Task 3). Run: MAP=name,x0,x1,y0,y1,step npm run journey
// (Node cannot run src modules, so this runs under Vitest.) Writes .superpowers/flight/map-<name>.json (heights on a
// grid, obstacle points, the path table, the stop cameras) for tools/journey/flightMap.py, and prints the clearance
// hits of the whole path, grouped by segment.
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { clearanceHits, obstaclesFrom } from '../../src/journey/clearance';
import { buildTable } from '../../src/journey/flight';
import { FLIGHT_PATH, flightKeys, uOfAt } from '../../src/journey/flightPath';
import { SHOTS } from '../../src/journey/shots';
import { STOPS } from '../../src/journey/stops';
import { buildTrack } from '../../src/journey/timeline';
import { loadWorldHeights, loadWorldObstacles } from './obstacles';

it('flight map', () => {
  const heightAt = loadWorldHeights();
  const pts = loadWorldObstacles();
  const track = buildTrack(STOPS);
  const table = buildTable(flightKeys(), heightAt, (at) => uOfAt(track, at));
  // segment starts along the table: the nearest table point to each segment's first key
  const starts = FLIGHT_PATH.map((seg) => {
    const k = seg.keys[0];
    let best = 0;
    let bd = Number.POSITIVE_INFINITY;
    table.pos.forEach((p, i) => {
      const d = k ? Math.hypot(p[0] - k.x, p[1] - k.y) : 0;
      if (d < bd) {
        bd = d;
        best = i * table.step;
      }
    });
    return { name: seg.name, s: best };
  });
  const segAt = (s: number) => [...starts].reverse().find((x) => x.s <= s)?.name ?? '?';
  const hits = clearanceHits(table, obstaclesFrom(pts), heightAt);
  const bySeg = new Map<string, typeof hits>();
  for (const h of hits) bySeg.set(segAt(h.s), [...(bySeg.get(segAt(h.s)) ?? []), h]);
  const dur = FLIGHT_PATH.reduce((sum, seg) => {
    let len = 0;
    let v = 0;
    seg.keys.forEach((k, i) => {
      const n = seg.keys[i + 1];
      if (n) {
        len += Math.hypot(n.x - k.x, n.y - k.y);
        v += ((k.v + n.v) / 2) * Math.hypot(n.x - k.x, n.y - k.y);
      }
    });
    return sum + (len > 0 ? len / (v / len) : 0);
  }, 0);
  console.log(`path ${table.length.toFixed(0)} m, nominal ${dur.toFixed(0)} s (joints not counted)`);
  console.log(
    `flown ${table.v.reduce((sum, v) => sum + table.step / Math.max(1, v), 0).toFixed(0)} s along the spline`,
  );
  for (const [name, hs] of bySeg) {
    const worst = hs.reduce((a, b) => (a.distance < b.distance ? a : b));
    console.log(
      `${name}: ${hs.length} hits (${hs.filter((h) => h.what === 'mesh').length} mesh), worst ${worst.what} ${worst.distance.toFixed(2)} m at s ${worst.s.toFixed(0)} (${worst.at.map((v) => v.toFixed(1)).join(', ')})`,
    );
  }
  if (!hits.length) console.log('clearance: no hits');
  const spec = process.env.MAP;
  if (!spec) return;
  const [name = 'map', ...nums] = spec.split(',');
  const [x0, x1, y0, y1, step = 2] = nums.map(Number) as number[];
  const nx = Math.floor(((x1 as number) - (x0 as number)) / step) + 1;
  const ny = Math.floor(((y1 as number) - (y0 as number)) / step) + 1;
  const heights: number[] = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++)
      heights.push(+heightAt((x0 as number) + i * step, (y1 as number) - j * step).toFixed(2));
  const inside = (p: number[]) =>
    (p[0] as number) >= (x0 as number) &&
    (p[0] as number) <= (x1 as number) &&
    (p[1] as number) >= (y0 as number) &&
    (p[1] as number) <= (y1 as number);
  mkdirSync('.superpowers/flight', { recursive: true });
  writeFileSync(
    `.superpowers/flight/map-${name}.json`,
    JSON.stringify({
      x0,
      x1,
      y0,
      y1,
      step,
      nx,
      ny,
      heights,
      obstacles: pts
        .filter(inside)
        .filter((_, i) => i % 3 === 0)
        .map((p) => p.map((v) => +v.toFixed(1))),
      path: table.pos.filter((_, i) => i % 4 === 0).map((p) => p.map((v) => +v.toFixed(1))),
      keys: flightKeys().map((k) => [k.x, k.y, k.agl, k.minZ ?? null]),
      hits: hits.filter((h) => inside(h.at)).map((h) => h.at.map((v) => +v.toFixed(1))),
      cams: Object.fromEntries(Object.entries(SHOTS).map(([k, v]) => [k, [v.cam[0], v.cam[1], v.eyeZ, v.look[0]]])),
    }),
  );
  console.log(`wrote .superpowers/flight/map-${name}.json (${nx}×${ny})`);
}, 300000);
