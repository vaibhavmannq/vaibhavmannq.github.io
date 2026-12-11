import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { blendHours, HOURS } from '../../src/journey/hours';
import { SHOTS } from '../../src/journey/shots';
import { APEX, coronaCurves, skyAngle } from '../../src/world/corona';

// s63 T4 (owner: "moon is always behind aurora when we go towards waterfall and when we move from waterfall to beach it
// comes from the right side very fast and goes from behind the aurora to left side"). Causes: Night's moon (140°, 22°
// up) hung between s50's two south curtains (112-238°), ahead of move 3; Night → Midnight blended its azimuth 140° →
// −82° the long way, through north (222° across every curtain in ~4 s of move 4), and Midnight's moon hung inside
// Midnight's curtains.

const midnight = JSON.parse(readFileSync('public/world/base/aurora.json', 'utf8')).midnight as number[][];
const LEAN = SHOTS.midnight.aurora?.lean ?? 0;

/** Every curtain's foot and rays as sky points (azimuth, elevation), as aurora.ts draws them. */
function curtainPoints(): [number, number][] {
  const pts: [number, number][] = [];
  // Night: rays up great circles toward the corona's apex
  for (const flat of coronaCurves())
    for (let i = 0; i < flat.length; i += 3) {
      const [az, el, h] = [flat[i] as number, flat[i + 1] as number, flat[i + 2] as number];
      const span = skyAngle([az, el], APEX);
      for (let s = 0; s <= 1; s += 0.1) {
        const w = Math.min(0.97, (h * s) / span);
        // slerp on the sphere in coast axes
        const u = (a: number, e: number) => {
          const r = Math.PI / 180;
          return [Math.sin(a * r) * Math.cos(e * r), Math.cos(a * r) * Math.cos(e * r), Math.sin(e * r)];
        };
        const p = u(az, el);
        const q = u(APEX[0], APEX[1]);
        const ang = (span * Math.PI) / 180;
        const s0 = Math.sin((1 - w) * ang) / Math.sin(ang);
        const s1 = Math.sin(w * ang) / Math.sin(ang);
        const v = [0, 1, 2].map((k) => s0 * (p[k] as number) + s1 * (q[k] as number));
        pts.push([
          (Math.atan2(v[0] as number, v[1] as number) * 180) / Math.PI,
          (Math.asin(Math.min(1, v[2] as number)) * 180) / Math.PI,
        ]);
      }
    }
  // Midnight: straight up, leaning
  for (const flat of midnight)
    for (let i = 0; i < flat.length; i += 3)
      for (let s = 0; s <= 1; s += 0.1)
        pts.push([(flat[i] as number) + LEAN * s, (flat[i + 1] as number) + (flat[i + 2] as number) * s]);
  return pts;
}

const moonAt = (a: keyof typeof HOURS, b: keyof typeof HOURS, w: number) => blendHours(HOURS[a], HOURS[b], w).moon;

describe('the moon (s63 T4)', () => {
  it("is never inside the aurora curtains' bearing at Night or Midnight (10° clear of every curtain)", () => {
    const pts = curtainPoints();
    for (const [a, b] of [
      ['night', 'night'],
      ['night', 'midnight'],
      ['midnight', 'midnight'],
    ] as const)
      for (let w = 0; w <= 1; w += 0.05) {
        const m = moonAt(a, b, w);
        if (!m || m.strength < 0.01) continue;
        const gap = Math.min(...pts.map((p) => skyAngle([m.az, m.el], p)));
        expect(
          gap,
          `${a}→${b} w ${w.toFixed(2)}: moon ${m.az.toFixed(0)}°, ${m.el.toFixed(0)}° up`,
        ).toBeGreaterThanOrEqual(10);
      }
  });

  it('moves at most 2° of sky per second of ride (Night → Midnight is ~4 s of move 4)', () => {
    const a = moonAt('night', 'midnight', 0) as NonNullable<ReturnType<typeof moonAt>>;
    const b = moonAt('night', 'midnight', 1) as NonNullable<ReturnType<typeof moonAt>>;
    expect(skyAngle([a.az, a.el], [b.az, b.el])).toBeLessThanOrEqual(8);
  });

  it('turning the hour at a rest moves the moon smoothly (no jump between 1% steps)', () => {
    for (const [a, b] of [
      ['night', 'midnight'],
      ['midnight', 'night'],
      ['bluehour', 'night'],
      ['midnight', 'beforedawn'],
    ] as const) {
      let prev = moonAt(a, b, 0);
      for (let w = 0.01; w <= 1.0001; w += 0.01) {
        const m = moonAt(a, b, w);
        if (prev && m)
          expect(skyAngle([prev.az, prev.el], [m.az, m.el]), `${a}→${b} at ${w.toFixed(2)}`).toBeLessThan(0.5);
        prev = m;
      }
    }
  });
});
