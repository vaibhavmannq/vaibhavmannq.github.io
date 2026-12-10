import { describe, expect, it } from 'vitest';
import { HOURS } from '../../src/journey/hours';
import { STOP_IDS, type Vec3 } from '../../src/journey/types';
import { relativeHour, whenAt, whenOf } from '../../src/journey/when';
import { LOOPS, mix } from '../../src/sound/mixer';
import { auroraWeights } from '../../src/world/aurora';
import { LANTERN_GLOW } from '../../src/world/lantern';
import { duskLitByHour, LIGHT_SPAN } from '../../src/world/lanterns';
import { fireflyWeight, nightWeight } from '../../src/world/nightlife';
import { PROJECT_GLOW } from '../../src/world/projectLanterns';
import { diagonal } from './diagonal';

// s62, Stage 3 spec T2-T4: the place/hour split leaves every frame of the journey as it was (the diagonal), and off
// it the hour's content follows the hour
const NIGHT = STOP_IDS.indexOf('night');
const restAt = (i: number) => diagonal().find((s) => s.kind === 'stop' && s.a === i);

describe('the split changes nothing with the hour at home', () => {
  it("the hour-read helpers give today's values on every frame", () => {
    for (const s of diagonal()) {
      const w = whenOf(s);
      expect(auroraWeights(w)).toEqual(auroraWeights(s));
      expect(fireflyWeight(s, w)).toBe(nightWeight(s));
      expect(relativeHour(PROJECT_GLOW, s, w)).toBe(1);
      expect(relativeHour(LANTERN_GLOW, s, w)).toBe(1);
    }
  });

  it("the sound mixes today's levels on every frame (place bed and hour bed read the same pair)", () => {
    const eye: Vec3 = [0, 3, 0];
    for (const s of diagonal()) {
      const a = STOP_IDS[s.a] ?? 'golden';
      const b = STOP_IDS[s.b] ?? a;
      const beaufort = HOURS[a].world.beaufort;
      const today = mix({ a, b, w: s.hourWeight, beaufort, eye });
      const split = mix({ a, b, w: s.hourWeight, hour: { a, b, w: whenOf(s).hourWeight }, beaufort, eye });
      for (const id of LOOPS) expect(split[id]).toBe(today[id]);
    }
  });
});

describe('off the diagonal the hour leads', () => {
  it('the falls keep their night life only at night hours', () => {
    const falls = restAt(NIGHT);
    if (!falls) throw new Error('no falls stop');
    expect(fireflyWeight(falls, whenAt(4))).toBe(1);
    expect(fireflyWeight(falls, whenAt(5))).toBe(1);
    expect(fireflyWeight(falls, whenAt(0))).toBe(0);
    expect(fireflyWeight(falls, whenAt(3.5))).toBeCloseTo(0.5, 12);
    // nowhere else, whatever the hour
    const beach = restAt(0);
    if (!beach) throw new Error('no beach stop');
    for (let h = 0; h <= 8; h += 0.5) expect(fireflyWeight(beach, whenAt(h))).toBe(0);
  });

  it('the project lanterns stay at the falls at every hour, softly lit by day', () => {
    const falls = restAt(NIGHT);
    if (!falls) throw new Error('no falls stop');
    for (let h = 0; h <= 8; h += 0.25) {
      const g = nightWeight(falls) * relativeHour(PROJECT_GLOW, falls, whenAt(h));
      expect(g).toBeGreaterThan(0.2);
      expect(g).toBeLessThanOrEqual(1);
    }
  });

  it("Dusk's lanterns light with the hour: none to Sunset, one by one into Dusk, all after; never backwards", () => {
    expect(duskLitByHour(whenAt(0))).toBe(0);
    expect(duskLitByHour(whenAt(1))).toBe(0);
    expect(duskLitByHour(whenAt(2))).toBe(999);
    expect(duskLitByHour(whenAt(1.5))).toBeGreaterThan(LIGHT_SPAN / 2);
    let prev = -1;
    for (let h = 0; h <= 8; h += 0.05) {
      const v = duskLitByHour(whenAt(h));
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });

  it("the sound's hour bed follows the hour, the place bed stays", () => {
    const eye: Vec3 = [0, 3, 0];
    const l = mix({ a: 'golden', b: 'golden', w: 0, hour: { a: 'night', b: 'night', w: 0 }, beaufort: 0, eye });
    expect(l['night-air']).toBeGreaterThan(0.5);
    expect(l['cove-lap']).toBeGreaterThan(0.5);
  });
});
