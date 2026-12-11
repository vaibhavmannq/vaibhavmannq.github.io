import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOWL } from '../../src/world/bowl';
import { createHeightSampler } from '../../src/world/heights';
import { PLATEAU, plateauBoulders, plateauPlants, plateauWoods, streamCourse, toLine } from '../../src/world/plateau';
import { PLANT_STRIDE } from '../../src/world/scatter';

// s63 T6 (owner, move 3: "fix this barren land while we go from blue hour to waterfall"; picked a dense meadow, trees
// and woods, rocks and streams, and "remove the boxy clumps"). The crossing reaches land at ~(−660, 65), 60 m up, and
// rides the plateau (22–35 m) south-east into the bowl's west gap; north of it lies the sea.

const base = JSON.parse(readFileSync('public/world/base/base.json', 'utf8'));
const bytes = readFileSync('public/world/base/heights.bin');
const h = createHeightSampler(new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2), base.heights);
const fromBowl = (x: number, y: number) => Math.hypot(x - BOWL.x, y - BOWL.y);

describe("move 3's plateau (s63 T6)", () => {
  it('no basalt prisms on the plateau: the boxy clumps are gone', () => {
    const build = readFileSync('src/world/build.ts', 'utf8');
    expect(build).not.toMatch(/plateauOutcrops/);
    expect(build).not.toMatch(/'outcrops-night'/);
  });

  const course = streamCourse(h);
  it('a stream rises on the plateau and runs down to the sea, under the flight', () => {
    const n = course.length / 4;
    expect(n).toBeGreaterThan(40);
    const z0 = course[2] as number;
    expect(z0).toBeGreaterThan(20);
    expect(course[(n - 1) * 4 + 2] as number).toBeLessThan(0.5);
    // downhill all the way (a stream never climbs; 0.3 m of slack for the sampler's steps)
    for (let i = 1; i < n; i++)
      expect(course[i * 4 + 2] as number).toBeLessThanOrEqual((course[(i - 1) * 4 + 2] as number) + 0.3);
    let len = 0;
    for (let i = 1; i < n; i++)
      len += Math.hypot(
        (course[i * 4] as number) - (course[i * 4 - 4] as number),
        (course[i * 4 + 1] as number) - (course[i * 4 - 3] as number),
      );
    expect(len).toBeGreaterThan(120);
    expect(len).toBeLessThan(900);
    // seen from the crossing: some of it within 120 m of the line the flight takes
    let near = Number.POSITIVE_INFINITY;
    for (let i = 0; i < n; i++) near = Math.min(near, toLine(course[i * 4] as number, course[i * 4 + 1] as number));
    expect(near).toBeLessThan(120);
    // wider downstream
    expect(course[(n - 1) * 4 + 3] as number).toBeGreaterThan(course[3] as number);
  });

  const off = (x: number, y: number) => {
    let d = Number.POSITIVE_INFINITY;
    for (let i = 0; i < course.length; i += 4)
      d = Math.min(d, Math.hypot(x - (course[i] as number), y - (course[i + 1] as number)));
    return d;
  };

  it('woods on the land, out of the bowl and the stream, thickening toward the bowl', () => {
    const w = plateauWoods(h, course);
    const n = w.length / 10;
    expect(n).toBeGreaterThan(80);
    let nearBowl = 0;
    let farBowl = 0;
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [w[i * 10 + 1] as number, w[i * 10 + 2] as number, w[i * 10 + 3] as number];
      expect(z).toBeGreaterThan(0.8);
      expect(fromBowl(x, y)).toBeGreaterThan(BOWL.radius + PLATEAU.bowlClear);
      expect(off(x, y)).toBeGreaterThan(2.5);
      if (fromBowl(x, y) < 300) nearBowl++;
      else farBowl++;
    }
    expect(nearBowl).toBeGreaterThan(farBowl * 1.3);
  });

  it('rounded boulders in drifts on the land, none in the stream or the bowl', () => {
    const b = plateauBoulders(h, course);
    expect(b.length).toBeGreaterThan(60);
    for (const s of b) {
      expect(s.z).toBeGreaterThan(0.8);
      expect(s.r).toBeGreaterThanOrEqual(0.4);
      expect(s.r).toBeLessThanOrEqual(2.6);
      expect(off(s.x, s.y)).toBeGreaterThan(s.r + 1);
      expect(fromBowl(s.x, s.y)).toBeGreaterThan(BOWL.radius + PLATEAU.bowlClear);
    }
  });

  it('a meadow of heather, rank grass and pale flowers along the crossing, on the land only', () => {
    const p = plateauPlants(h, course, 9);
    const n = p.length / PLANT_STRIDE;
    expect(n).toBeGreaterThan(5000);
    const kinds = new Set<number>();
    for (let i = 0; i < n; i++) {
      const o = i * PLANT_STRIDE;
      expect(p[o + 2] as number).toBeGreaterThan(0.8);
      expect(p[o + 6]).toBe(9);
      expect(toLine(p[o] as number, p[o + 1] as number)).toBeLessThanOrEqual(PLATEAU.half + 1);
      expect(fromBowl(p[o] as number, p[o + 1] as number)).toBeGreaterThan(BOWL.radius + PLATEAU.bowlClear);
      kinds.add(p[o + 5] as number);
    }
    expect(kinds.size).toBeGreaterThanOrEqual(3);
  });
});
