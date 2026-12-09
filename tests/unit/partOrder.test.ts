import { describe, expect, it } from 'vitest';
import { missingOnTheWay } from '../../src/world/partOrder';

describe('missingOnTheWay (B2, s54)', () => {
  it('lists the parts a flight to the next rest shows that have not joined, and nothing beyond that rest', () => {
    const names = ['terrain', 'scrub', 'lanterns', 'aurora', 'falls', 'unknown'];
    const joined = new Set(['terrain']);
    expect(missingOnTheWay(names, joined, ['sunset'])).toEqual(['scrub']);
    expect(missingOnTheWay(names, joined, ['bluehour'])).toEqual(['scrub', 'lanterns']);
    expect(
      missingOnTheWay(
        names,
        new Map([
          ['scrub', 1],
          ['terrain', 1],
        ]),
        ['sunset'],
      ),
    ).toEqual([]);
  });
});
