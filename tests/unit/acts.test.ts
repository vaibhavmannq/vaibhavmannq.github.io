import { describe, expect, it } from 'vitest';
import { passRanges } from '../../src/journey/cloudPass';
import { buildTable } from '../../src/journey/flight';
import { ACTS, actAt, FLIGHT_PATH, flightKeys, SEGMENT_ACT, uOfAt } from '../../src/journey/flightPath';
import { STOPS } from '../../src/journey/stops';
import { buildTrack } from '../../src/journey/timeline';
import { shownParts } from '../../src/world/partOrder';

const track = buildTrack(STOPS);
const table = buildTable(
  flightKeys(),
  () => 0,
  (at) => uOfAt(track, at),
);
const ranges = passRanges(FLIGHT_PATH, table);

describe('acts', () => {
  it('gives every segment an act', () => {
    for (const seg of FLIGHT_PATH) expect(ACTS, seg.name).toContain(SEGMENT_ACT[seg.name]);
  });
  it('changes act only inside a cloud pass', () => {
    let last = actAt(table, FLIGHT_PATH, 0);
    expect(last).toBe('cove');
    const seen = new Set([last]);
    for (let s = 1; s <= table.length; s += 1) {
      const a = actAt(table, FLIGHT_PATH, s);
      if (a !== last)
        expect(
          ranges.some((r) => s > r.s0 && s < r.s1),
          `${last}→${a} at ${s}`,
        ).toBe(true);
      seen.add(a);
      last = a;
    }
    expect([...seen].sort()).toEqual([...ACTS].sort());
    expect(last).toBe('cove');
  });
  it('shows the ground, the sea, the sky and the clouds everywhere, and anything it does not know', () => {
    const all = ['terrain', 'sea', 'sky', 'dressing', 'clouds', 'cloudshell', 'passclouds', 'somethingnew'];
    for (const act of ACTS) expect([...shownParts(act, all)].sort()).toEqual([...all].sort());
  });
  it('keeps the arch and stacks wherever they can be seen, the cove only in the cove (Review Focus 5)', () => {
    for (const act of ['cove', 'arch'] as const) {
      expect(shownParts(act, ['arch', 'stacks']).size).toBe(2);
    }
    expect(shownParts('ridge', ['grove', 'meadow', 'lanterns']).size).toBe(0);
    expect(shownParts('cove', ['falls', 'bowl', 'ridge']).size).toBe(0);
    expect(shownParts('ridge', ['aurora', 'ridge', 'cloud']).size).toBe(3);
  });
});
