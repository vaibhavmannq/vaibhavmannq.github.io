import { describe, expect, it } from 'vitest';
import { openingRest } from '../../src/overlay/links';

describe('the rest a visit opens on', () => {
  it('takes the rest or the stay a link names', () => {
    expect(openingRest('?rest=3&hour=firstlight', '')).toBe(3);
    expect(openingRest('?stay=1', '')).toBe(1);
  });
  it('lets the rest win over a hash (s66: every address was given #golden, and the first view waited for the beach)', () => {
    expect(openingRest('?rest=1', '#golden')).toBe(1);
  });
  it('opens an older address at the place it names', () => {
    expect(openingRest('', '#night')).toBe(3);
    expect(openingRest('', '#sunrise')).toBe(4);
  });
  it('opens at the beach with nothing named, or a place with no rest', () => {
    expect(openingRest('', '')).toBe(0);
    expect(openingRest('?rest=', '#dusk')).toBe(0);
    expect(openingRest('?rest=abc', '#foo')).toBe(0);
  });
  it('keeps to the rests there are', () => {
    expect(openingRest('?rest=9', '')).toBe(4);
    expect(openingRest('?rest=-2', '')).toBe(0);
  });
});
