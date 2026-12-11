import type { AuroraShot } from '../journey/shots';

/**
 * Night's aurora seen from under the curtain (plan M5 Task 3; Amendment 1 §5 "Aurora"; reference book §5; owner
 * `aurora` 2, 3, 8, 9, 11; research/m5-night-references.md "The aurora"). Rays run along the field lines, which seen
 * from underneath converge on one point high in the sky (a corona), so every ray here runs along a great circle toward
 * `APEX`; the curtains fold as they cross the sky, of different lengths and brightness; one band lies low over the
 * bowl's open west side. Pure data in the shape the aurora part takes (aurora.ts `AuroraData.night`): per curtain,
 * `CORONA_SAMPLES` × (azimuth, foot elevation, ray length), degrees, azimuth from north clockwise (coast axes).
 * Replaces the Blender-baked lines for Night; Midnight's do not change.
 */
export const CORONA_SAMPLES = 131;
/**
 * Where the rays meet: styled (D2) a little toward the view and lower than the magnetic zenith, so the fan shows in a
 * frame whose top is 29° up (owner photos 3, 9: rays fanning from a point above the frame).
 */
export const APEX: [number, number] = [-22, 64];

interface Curtain {
  /** azimuth at the start and the end, degrees */
  az: [number, number];
  /** foot elevation at the start and the end */
  el: [number, number];
  /** a fold: amplitude in degrees of azimuth (an S-curve), and how many times it bends */
  fold: [number, number];
  /** share of the way to the apex the rays reach */
  reach: number;
  brightness: number;
}

/** The curtains, nearest and brightest first. */
export const CURTAINS: readonly Curtain[] = [
  // the main fold, its foot over the falls and the far rim; s37 (finish plan §3 Night 4; the render: one long curtain
  // inside the frame's upper third, its bright foot ~19° up, its rays ~10° long): lower and shorter, so the fold's
  // brightest part sits inside the frame instead of two blobs cut by its top (was el 21-27, reach 0.88)
  { az: [-74, 30], el: [16.5, 19.5], fold: [10, 1.3], reach: 0.3, brightness: 1 },
  // a second fold higher up, seen when the visitor looks up (s37: dimmer, so the frame's top is not two blobs)
  { az: [-52, 58], el: [33, 38], fold: [7, 2.2], reach: 0.55, brightness: 0.45 },
  // the low band over the open west side (Amendment 1 §5), lying in the lagoon's mirror
  { az: [-86, -12], el: [9, 12], fold: [4, 1.2], reach: 0.3, brightness: 0.7 },
  // s37: the render's second, lower curtain over the right of the frame, behind the falls
  { az: [-4, 44], el: [9.5, 12.5], fold: [5, 1], reach: 0.2, brightness: 0.7 },
  // s50 (D81 item 4, owner: "Blue hour → falls ... no aurora"; carry: move 3's dark plain): every curtain above hung in
  // the north, behind move 3's crossing (it flies ~147° to the crater), so the aurora only appeared at the rest. A
  // display strong enough to make a corona fills the whole sky (reference book §5; owner aurora 2, 4, 8: overhead and
  // all round), so two curtains hang in the south-east and south, ahead of the crossing. Night's own frame (yaw −19°,
  // 20 mm: about −61°..+23°) never sees them.
  // s63 T4 (owner: the moon "always behind aurora" on move 3): they hung across Night's moon (140°, 22° up); now they
  // start 16° and 26° further round, the closest they can come with the moon 10° clear (tests/unit/moon.test.ts), so on
  // move 3 the moon rides ahead-left and the curtains hang to its right.
  { az: [156, 252], el: [12, 16], fold: [9, 1.4], reach: 0.22, brightness: 0.8 },
  { az: [166, 262], el: [27, 33], fold: [6, 1.9], reach: 0.3, brightness: 0.4 },
];

/** s50: the curtains Night's frame never shows (ahead of move 3's crossing); the first SOUTH_FROM are north of east. */
export const SOUTH_FROM = 4;

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const unit = (az: number, el: number) => [
  Math.sin(rad(az)) * Math.cos(rad(el)),
  Math.cos(rad(az)) * Math.cos(rad(el)),
  Math.sin(rad(el)),
];

/** Pure: angle in degrees between two sky directions. */
export function skyAngle(a: [number, number], b: [number, number]): number {
  const p = unit(...a);
  const q = unit(...b);
  return deg(Math.acos(Math.min(1, Math.max(-1, p[0]! * q[0]! + p[1]! * q[1]! + p[2]! * q[2]!))));
}

/** Pure: the curtains' base lines (aurora.ts `AuroraData.night`). */
export function coronaCurves(): number[][] {
  return CURTAINS.map((c) => {
    const out: number[] = [];
    for (let i = 0; i < CORONA_SAMPLES; i++) {
      const t = i / (CORONA_SAMPLES - 1);
      const az = c.az[0] + (c.az[1] - c.az[0]) * t + c.fold[0] * Math.sin(2 * Math.PI * c.fold[1] * t);
      const el = c.el[0] + (c.el[1] - c.el[0]) * t + 1.5 * Math.sin(2 * Math.PI * (c.fold[1] * t + 0.25));
      out.push(az, el, c.reach * skyAngle([az, el], APEX));
    }
    return out;
  });
}

/** Night's aurora settings with the corona's curtains in place of the baked bands (same colours and rays). */
export function coronaShot(base: AuroraShot): AuroraShot {
  return {
    ...base,
    lean: 0,
    apex: APEX,
    bands: CURTAINS.map((c) => [c.az[0], c.az[1], c.el[0], c.el[1], 0, c.fold[0], c.brightness]),
  };
}
