import { describe, expect, it } from 'vitest';
import { targetFromLocation } from '../../src/overlay/links';

describe('the place a link names', () => {
  it('reads the place from the hash', () => {
    expect(targetFromLocation('#night', '')).toBe(4);
  });

  it('answers -1 for an unknown place, so the visit starts at Golden (Review Focus 2)', () => {
    expect(targetFromLocation('#foo', '')).toBe(-1);
    expect(targetFromLocation('', '')).toBe(-1);
  });

  it('also reads ?stop=, the test flag', () => {
    expect(targetFromLocation('', '?stop=sunrise')).toBe(8);
  });
});
