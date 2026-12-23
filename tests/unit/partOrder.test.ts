import { describe, expect, it } from 'vitest';
import { REST_STOPS } from '../../src/journey/scenes';
import { missingOnTheWay, neededSoon, PART_STOPS } from '../../src/world/partOrder';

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

describe('missingOnTheWay from a rest further on', () => {
  it('leaves out what lies wholly behind, never what comes back into view', () => {
    const names = ['scrub', 'edge-dusk', 'cliffs', 'caps', 'falls'];
    expect(missingOnTheWay(names, new Set(), ['night'], ['bluehour'])).toEqual(['cliffs', 'caps', 'falls']);
    expect(missingOnTheWay(names, new Set(), ['firstlight', 'sunrise'], ['night'])).toEqual(['cliffs', 'falls']);
  });
});

describe('neededSoon: the packs’ parts made behind the loading screen', () => {
  const packs = [
    ...['pebbles', 'cliffs', 'grove', 'plateau-woods', 'approach-woods', 'lonetree', 'scrub', 'edge-dusk'],
    ...['edge-sunrise', 'rimtrees', 'caps', 'arch', 'stacks', 'plankton'],
  ];
  const at = (i: number) => ({
    here: REST_STOPS[i] ?? [],
    before: REST_STOPS[i - 1] ?? [],
    after: REST_STOPS[i + 1] ?? [],
  });
  const later = (i: number) => {
    const soon = neededSoon(packs, at(i));
    return packs.filter((n) => !soon.has(n)).sort();
  };

  it('at each rest leaves for later only what is neither here, nor on the first move, nor at the rest before', () => {
    expect(later(0)).toEqual(
      [
        'approach-woods',
        'caps',
        'edge-dusk',
        'edge-sunrise',
        'lonetree',
        'plankton',
        'plateau-woods',
        'rimtrees',
      ].sort(),
    );
    expect(later(1)).toEqual(['approach-woods', 'edge-sunrise', 'lonetree', 'plateau-woods', 'rimtrees']);
    expect(later(2)).toEqual(['approach-woods', 'edge-dusk', 'edge-sunrise', 'lonetree']);
    expect(later(3)).toEqual(['edge-dusk', 'scrub']);
    expect(later(4)).toEqual(['caps', 'edge-dusk', 'lonetree', 'plankton', 'scrub']);
  });

  it('never leaves out a part of the opening place or of a link’s hour', () => {
    for (const [i, stops] of REST_STOPS.entries())
      for (const hour of ['golden', 'bluehour', 'midnight'] as const) {
        const soon = neededSoon(packs, { ...at(i), here: [...stops, hour] });
        for (const n of packs)
          if ([...stops, hour].some((s) => PART_STOPS[n]?.has(s))) expect(soon.has(n), `${n} at ${i}`).toBe(true);
      }
  });
});
