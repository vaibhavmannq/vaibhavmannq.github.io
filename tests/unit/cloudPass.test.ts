import { describe, expect, it } from 'vitest';
import { cloudAt, cloudProfile, passRanges, thickSeconds } from '../../src/journey/cloudPass';
import { buildTable, createFlight, type Key } from '../../src/journey/flight';
import { FLIGHT_PATH, flightKeys, type Segment, uOfAt } from '../../src/journey/flightPath';
import { STOPS } from '../../src/journey/stops';
import { buildTrack } from '../../src/journey/timeline';

const k = (y: number): Key => ({ x: 0, y, agl: 2, v: 20, at: '' });
const path: Segment[] = [
  { name: 'beach', keys: [k(0), k(100)] },
  { name: 'pass1', crossing: true, keys: [k(300), k(600)] },
  { name: 'arch', keys: [k(900), k(1000)] },
];
const table = buildTable(
  path.flatMap((s) => s.keys),
  () => 0,
  () => 0,
);

describe('the cloud profile', () => {
  it('knows where each key lies along the table', () => {
    expect(table.keyS).toHaveLength(6);
    expect(table.keyS[0]).toBe(0);
    expect(table.keyS[5]).toBeCloseTo(table.length, 6);
    for (let i = 1; i < 6; i++) expect(table.keyS[i]).toBeGreaterThan(table.keyS[i - 1] as number);
    expect(table.keyS[2]).toBeCloseTo(300, 0);
  });
  it('finds the crossings as ranges from their first key to their last', () => {
    const r = passRanges(path, table);
    expect(r).toHaveLength(1);
    expect(r[0]?.name).toBe('pass1');
    expect(r[0]?.s0).toBeCloseTo(300, 0);
    expect(r[0]?.s1).toBeCloseTo(600, 0);
  });
  it('is clear outside the crossing and ramps over 2.5 s of flight inside each end, without turning back', () => {
    const prof = cloudProfile(table, passRanges(path, table));
    expect(cloudAt(table, prof, 0)).toBe(0);
    expect(cloudAt(table, prof, 299)).toBe(0);
    expect(cloudAt(table, prof, 601)).toBe(0);
    expect(cloudAt(table, prof, 450)).toBe(1);
    expect(cloudAt(table, prof, 351)).toBe(1); // 2.5 s at 20 m/s = 50 m after 300
    expect(cloudAt(table, prof, 325)).toBeGreaterThan(0.2);
    expect(cloudAt(table, prof, 325)).toBeLessThan(0.8);
    let last = 0;
    for (let s = 300; s <= 350; s += 0.5) {
      const a = cloudAt(table, prof, s);
      expect(a).toBeGreaterThanOrEqual(last - 1e-9);
      last = a;
    }
    for (let s = 550; s <= 600; s += 0.5) {
      const a = cloudAt(table, prof, s);
      expect(a).toBeLessThanOrEqual(last + 1e-9);
      last = a;
    }
    const thick = thickSeconds(table, prof, passRanges(path, table)[0] as never);
    expect(thick).toBeGreaterThan(200 / 20);
    expect(thick).toBeLessThan(300 / 20);
  });
  it("holds each of the real route's four passes thick for 3–6 s (spec §4)", () => {
    const track = buildTrack(STOPS);
    const real = buildTable(
      flightKeys(),
      () => 0,
      (at) => uOfAt(track, at),
    );
    const ranges = passRanges(FLIGHT_PATH, real);
    expect(ranges.map((r) => r.name)).toEqual(['pass1', 'pass2', 'pass3', 'pass4']);
    const prof = cloudProfile(real, ranges);
    for (const r of ranges) {
      const t = thickSeconds(real, prof, r);
      expect(t, r.name).toBeGreaterThanOrEqual(3);
      expect(t, r.name).toBeLessThanOrEqual(6);
    }
  });
  it('is carried in every flight frame, and Fly again starts clear (Review Focus 2)', () => {
    const prof = cloudProfile(table, passRanges(path, table));
    const f = createFlight(table, undefined, prof);
    f.start();
    let fr = f.step(0, [0, 0], false, 16 / 9, 0);
    for (let i = 0; i < 400; i++) {
      fr = f.step(0.05, [0, 0], false, 16 / 9, i * 0.05);
      expect(fr.cloud).toBeCloseTo(cloudAt(table, prof, fr.s), 6);
    }
    expect(fr.s).toBeGreaterThan(300);
    f.restart();
    expect(f.step(0, [0, 0], false, 16 / 9, 0).cloud).toBe(0);
  });
});
