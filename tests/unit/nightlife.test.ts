import { describe, expect, it } from 'vitest';
import { SHOTS } from '../../src/journey/shots';
import { BOWL, wallRadius } from '../../src/world/bowl';
import {
  CLUMP_BLADES,
  FIREFLIES,
  fireflyHomes,
  fireflyLight,
  flashPeriod,
  NIGHT_REEDS_ON,
  nightWeight,
  REEDS,
  reedClumpSites,
  reedClumps,
  reedPlants,
  reedShare,
} from '../../src/world/nightlife';

describe("Night's fireflies and reeds (plan M5 Task 4; book §6; owner fireflies videos 1-3)", () => {
  // s63 T5 (owner: the glows "too big and blobby, all in one clump, should blink, too bright and yellow")
  it('flash about ¾ s once every 5-6.5 s, dark in between, each on its own clock', () => {
    for (const seed of [0, 0.3, 0.9]) {
      const p = flashPeriod(seed);
      expect(p).toBeGreaterThanOrEqual(5.3);
      expect(p).toBeLessThanOrEqual(6.5);
      let on = 0;
      for (let t = 0; t < p; t += 0.01) if (fireflyLight(t, seed) > 0.1) on += 0.01;
      expect(on).toBeGreaterThan(0.4);
      // blink duty at most 30 %
      expect(on / p).toBeLessThanOrEqual(0.3);
      expect(Math.min(...Array.from({ length: 600 }, (_, i) => fireflyLight(i * 0.01, seed)))).toBe(0);
    }
    // each its own phase: no two share a seed, and at any moment most are dark
    const homes = fireflyHomes();
    const seeds = new Set(Array.from({ length: FIREFLIES }, (_, i) => homes[i * 4 + 3]));
    expect(seeds.size).toBe(FIREFLIES);
    for (const t of [0, 1.7, 3.3, 10]) {
      let bright = 0;
      for (let i = 0; i < FIREFLIES; i++) if (fireflyLight(t, homes[i * 4 + 3] as number) > 0.5) bright++;
      expect(bright).toBeLessThan(FIREFLIES * 0.3);
    }
  });

  it('reduced motion: a slow fade, no pulse', () => {
    for (const seed of [0, 0.4, 0.8]) {
      const v = Array.from({ length: 2000 }, (_, i) => fireflyLight(i * 0.05, seed, true));
      for (let i = 1; i < v.length; i++) expect(Math.abs((v[i] as number) - (v[i - 1] as number))).toBeLessThan(0.02);
      expect(Math.max(...v)).toBeLessThanOrEqual(0.6);
      expect(Math.min(...v)).toBeGreaterThan(0.05);
    }
  });

  it("spread over the whole bowl, pool, banks and the walls' ledges: no 5 m cell holds more than 25 %", () => {
    const h = fireflyHomes();
    const cells = new Map<string, number>();
    let high = 0;
    for (let i = 0; i < FIREFLIES; i++) {
      const x = h[i * 4] as number;
      const y = h[i * 4 + 1] as number;
      const az = (Math.atan2(x - BOWL.x, y - BOWL.y) * 180) / Math.PI;
      expect(Math.hypot(x - BOWL.x, y - BOWL.y)).toBeLessThan(wallRadius(az));
      expect(h[i * 4 + 2]).toBeGreaterThanOrEqual(0.3);
      expect(h[i * 4 + 2]).toBeLessThanOrEqual(7);
      if ((h[i * 4 + 2] as number) > 2.5) high++;
      const k = `${Math.floor(x / 5)},${Math.floor(y / 5)}`;
      cells.set(k, (cells.get(k) ?? 0) + 1);
    }
    expect(Math.max(...cells.values())).toBeLessThanOrEqual(FIREFLIES * 0.25);
    // not all in front of the stop: some on the far side of the pool, some up among the ledges and bushes
    const [cx, cy] = SHOTS.night.cam;
    let far = 0;
    for (let i = 0; i < FIREFLIES; i++)
      if (Math.hypot((h[i * 4] as number) - cx, (h[i * 4 + 1] as number) - cy) > 30) far++;
    expect(far).toBeGreaterThan(FIREFLIES * 0.25);
    expect(high).toBeGreaterThan(FIREFLIES * 0.15);
  });

  it('frames the view with reeds and never hides the falls behind them', () => {
    const r = reedPlants();
    const [cx, cy] = SHOTS.night.cam;
    const yaw = SHOTS.night.look[0];
    for (let i = 0; i < REEDS; i++) {
      const x = r[i * 6] as number;
      const y = r[i * 6 + 1] as number;
      const d = Math.hypot(x - cx, y - cy);
      const bearing = ((((Math.atan2(x - cx, y - cy) * 180) / Math.PI - yaw + 540) % 360) - 180) as number;
      const tall = r[i * 6 + 2] as number;
      // anything near the falls' bearing (+17°) stays under the eye (1 m), so it sits below the far shore
      if (Math.abs(bearing - 17) < 10) expect(tall).toBeLessThan(0.5);
      expect(d).toBeGreaterThan(1.2);
    }
  });

  it('Task 20f: clumps the reeds in the lower corners and along the buttress, none mid-water', () => {
    const r = reedClumps();
    const [cx, cy] = SHOTS.night.cam;
    const yaw = SHOTS.night.look[0];
    let corners = 0;
    let buttress = 0;
    for (let i = 0; i < CLUMP_BLADES; i++) {
      const x = r[i * 7] as number;
      const y = r[i * 7 + 1] as number;
      const d = Math.hypot(x - cx, y - cy);
      const bearing = ((((Math.atan2(x - cx, y - cy) * 180) / Math.PI - yaw + 540) % 360) - 180) as number;
      const tall = r[i * 7 + 2] as number;
      const az = (Math.atan2(x - BOWL.x, y - BOWL.y) * 180) / Math.PI;
      expect(Math.hypot(x - BOWL.x, y - BOWL.y)).toBeLessThan(wallRadius(az) - 2);
      expect(d).toBeGreaterThan(1.2);
      if (Math.abs(bearing - 17) < 10) expect(tall).toBeLessThan(0.5);
      // the middle of the frame stays open water: every blade off to a side
      expect(Math.abs(bearing)).toBeGreaterThan(d < 6 ? 15 : 22);
      expect(bearing < 0 || d < 6).toBe(true); // far ones only on the buttress's (left) side
      if (d < 5) corners++;
      else buttress++;
      expect(r[i * 7 + 6]).toBeGreaterThan(0.007); // s37: thinner blades (finish plan §3 Night 2)
    }
    expect(corners).toBeGreaterThan(CLUMP_BLADES * 0.5);
    expect(buttress).toBeGreaterThan(CLUMP_BLADES * 0.2);
    // both corners
    const side = (s: number) =>
      Array.from({ length: CLUMP_BLADES }, (_, i) => i).filter((i) => {
        const x = r[i * 7] as number;
        const y = r[i * 7 + 1] as number;
        const b = (((Math.atan2(x - cx, y - cy) * 180) / Math.PI - yaw + 540) % 360) - 180;
        return Math.hypot(x - cx, y - cy) < 5 && Math.sign(b) === s;
      }).length;
    expect(side(-1)).toBeGreaterThan(CLUMP_BLADES * 0.2);
    expect(side(1)).toBeGreaterThan(CLUMP_BLADES * 0.2);
  });

  it('Task 20f: any tier draws some of every clump (low a complete picture first, D54)', () => {
    const r = reedClumps();
    const sites = reedClumpSites();
    const n = Math.round(CLUMP_BLADES * reedShare(0.4));
    expect(reedShare(0.4)).toBe(0.5);
    expect(reedShare(1)).toBe(1);
    const per = new Array(sites.length).fill(0) as number[];
    for (let i = 0; i < n; i++) {
      const x = r[i * 7] as number;
      const y = r[i * 7 + 1] as number;
      let best = 0;
      sites.forEach((s, k) => {
        const b = sites[best] as (typeof sites)[number];
        if (Math.hypot(x - s[0], y - s[1]) < Math.hypot(x - b[0], y - b[1])) best = k;
      });
      per[best] = (per[best] as number) + 1;
    }
    for (const c of per) expect(c).toBeGreaterThan(8);
  });

  it('the new reeds on', () => {
    expect(NIGHT_REEDS_ON).toBe(true);
  });

  it('show only around Night', () => {
    expect(nightWeight({ a: 4, b: 4, hourWeight: 0 })).toBe(1);
    expect(nightWeight({ a: 3, b: 4, hourWeight: 0.25 })).toBe(0.25);
    expect(nightWeight({ a: 2, b: 2, hourWeight: 0 })).toBe(0);
  });
});
