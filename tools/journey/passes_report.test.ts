// Each cloud pass's length, time and thick seconds, and the whole flight's time (plan F2 Task 1). Run:
// npx vitest run --config tools/journey/vitest.config.ts --root . --silent=false --reporter=verbose tools/journey/passes_report.test.ts
import { it } from 'vitest';
import { cloudProfile, passRanges, thickSeconds } from '../../src/journey/cloudPass';
import { buildTable } from '../../src/journey/flight';
import { FLIGHT_PATH, flightKeys, uOfAt } from '../../src/journey/flightPath';
import { STOPS } from '../../src/journey/stops';
import { buildTrack } from '../../src/journey/timeline';

it('passes', () => {
  const track = buildTrack(STOPS);
  const t = buildTable(
    flightKeys(),
    () => 0,
    (at) => uOfAt(track, at),
  );
  const r = passRanges(FLIGHT_PATH, t);
  const p = cloudProfile(t, r);
  const secs = (a: number, b: number) => {
    let x = 0;
    for (let i = Math.round(a / t.step); i < Math.round(b / t.step); i++) x += t.step / Math.max(1, t.v[i] as number);
    return x;
  };
  for (const q of r)
    console.log(
      q.name,
      `s ${Math.round(q.s0)}-${Math.round(q.s1)}`,
      Math.round(q.s1 - q.s0),
      'm',
      secs(q.s0, q.s1).toFixed(1),
      's, thick',
      thickSeconds(t, p, q).toFixed(1),
    );
  console.log('flown', secs(0, t.length).toFixed(0));
});
