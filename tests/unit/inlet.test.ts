import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STOP_IDS } from '../../src/journey/types';
import { createHeightSampler } from '../../src/world/heights';
import {
  APPROACH_OWNER,
  approachBoulders,
  approachPlants,
  approachShown,
  approachWoods,
  INLET,
  INLET_OWNER,
  inletGrass,
  inletShown,
  inletToe,
} from '../../src/world/inlet';
import { PLANT, PLANT_STRIDE } from '../../src/world/scatter';
import { seaLines } from '../../src/world/sea';

// s63 T7 (owner: the inlet's "fake beach and green", "fake stones at top left"; picked a real sand beach, sharper
// denser grass, a rocky shore, and the stones that show only at the end removed)
const base = JSON.parse(readFileSync('public/world/base/base.json', 'utf8'));
const bytes = readFileSync('public/world/base/heights.bin');
const h = createHeightSampler(new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2), base.heights);
const id = (s: string) => STOP_IDS.indexOf(s as (typeof STOP_IDS)[number]);

describe("the inlet's shore and green (s63 T7)", () => {
  it('no far stacks or reef that only the end of the ride shows', () => {
    const build = readFileSync('src/world/build.ts', 'utf8');
    expect(build).not.toMatch(/createFarStacks|'farStacks'/);
  });

  it("the inlet's own rocks and grass show at all three of its stops and their flights, never elsewhere", () => {
    for (const s of ['golden', 'firstlight', 'sunrise']) expect(inletShown({ a: id(s), b: id(s) })).toBe(true);
    expect(inletShown({ a: id('beforedawn'), b: id('firstlight') })).toBe(true);
    expect(inletShown({ a: id('night'), b: id('night') })).toBe(false);
    expect(inletShown({ a: id('bluehour'), b: id('night') })).toBe(false);
  });

  it("rocks along the cliffs' toe, on the shore, none at a stop's eye", () => {
    const rocks = inletToe(h);
    expect(rocks.length).toBeGreaterThan(40);
    for (const p of rocks) {
      expect(p.z).toBeGreaterThan(-1);
      expect(p.z).toBeLessThan(7);
      expect(p.r).toBeLessThanOrEqual(2);
    }
  });

  it('dense rank grass over the clifftops, tall clumps most', () => {
    const g = inletGrass(h, INLET_OWNER);
    const n = g.length / PLANT_STRIDE;
    expect(n).toBeGreaterThan(5000);
    let tall = 0;
    for (let i = 0; i < n; i++) {
      const o = i * PLANT_STRIDE;
      expect(g[o + 2] as number).toBeGreaterThanOrEqual(8);
      expect(g[o + 6]).toBe(INLET_OWNER);
      expect(Math.hypot((g[o] as number) - INLET.centre[0], (g[o + 1] as number) - INLET.centre[1])).toBeLessThan(
        INLET.radius,
      );
      if (g[o + 5] === PLANT.tall) tall++;
    }
    expect(tall).toBeGreaterThan(n * 0.5);
  });
});

describe('the way into the inlet (s67, the owner: "barren and just green sheet")', () => {
  it('shows from the flight out of the falls to the end, never before', () => {
    expect(approachShown({ a: id('midnight'), b: id('beforedawn'), kind: 'flight' })).toBe(true);
    expect(approachShown({ a: id('sunrise'), b: id('sunrise'), kind: 'stop' })).toBe(true);
    expect(approachShown({ a: id('golden'), b: id('golden'), kind: 'stop' })).toBe(false);
    expect(approachShown({ a: id('bluehour'), b: id('night'), kind: 'flight' })).toBe(false);
  });

  it('woods on dry ground, trees above the beach, all inside what a phone draws', () => {
    const w = approachWoods(h);
    expect(w.length / 10).toBeGreaterThan(300);
    expect(w.length / 10).toBeLessThan(700);
    for (let i = 0; i < w.length; i += 10) expect(w[i + 3] as number).toBeGreaterThan(w[i] === 3 ? 3.5 : 7.9);
  });

  it('heath and boulders there too, the same every time', () => {
    const p = approachPlants(h, APPROACH_OWNER);
    expect(p.length / PLANT_STRIDE).toBeGreaterThan(4000);
    expect(p.length / PLANT_STRIDE).toBeLessThan(12000);
    expect(approachPlants(h, APPROACH_OWNER)).toEqual(p);
    expect(approachBoulders(h).length).toBeGreaterThan(150);
  });
});

describe('the sea sheet (s67: one 16 km quad made the waterline jump on the phone)', () => {
  it('is fine where the visitor goes, reaches the horizon, and has no repeated line', () => {
    const l = seaLines();
    expect(l[0]).toBe(-8000);
    expect(l[l.length - 1]).toBe(8000);
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1] as number, l[i] as number];
      expect(b).toBeGreaterThan(a);
      if (Math.abs(a) <= 2300 && Math.abs(b) <= 2400) expect(b - a).toBeLessThanOrEqual(100);
    }
    expect(l.length).toBeLessThan(80);
  });
});
