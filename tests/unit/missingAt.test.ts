import { describe, expect, it } from 'vitest';
import { missingAt, PART_STOPS } from '../../src/world/partOrder';

// s64 (Stage 3 §4.5): an hour is offered only once the parts it shows have joined
describe('the parts an hour still waits for', () => {
  it('lists only unjoined parts that show at that hour', () => {
    const names = Object.keys(PART_STOPS);
    const atNight = names.filter((n) => PART_STOPS[n]?.has('night'));
    expect(atNight.length).toBeGreaterThan(0);
    expect(missingAt(names, new Set(), 'night').sort()).toEqual(atNight.sort());
    expect(missingAt(names, new Set(names), 'night')).toEqual([]);
    expect(missingAt(['not-a-part'], new Set(), 'night')).toEqual([]);
  });
});
