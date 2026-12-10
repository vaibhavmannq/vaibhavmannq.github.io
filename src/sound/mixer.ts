import { type StopId, toThree, type Vec3 } from '../journey/types';
import { fallsLayout } from '../world/bowl';

/**
 * Sound (plan M8 Task 9; design `docs/superpowers/specs/2026-11-20-sound-design.md`; reference book §11). Pure: what
 * each ambience loop's level is this frame, from the two places the frame blends, how far the hour has turned, the
 * wind's force and where the eye is. The engine (engine.ts) only follows these numbers.
 */

export const LOOPS = [
  'cove-lap',
  'cove-evening',
  'open-sea',
  'falls',
  'night-air',
  'ridge-wind',
  'dawn-chorus',
] as const;
export type LoopId = (typeof LOOPS)[number];
export type Levels = Record<LoopId, number>;

/**
 * Each place's bed, 0..1 per loop (book §11): calm water laps in the cove; Dusk adds the turf's crickets; Blue hour is
 * open swell against the stacks; Night the falls (placed, see `fallsNear`) under a faint night air; Midnight the ridge's
 * wind; Before dawn the night air thinning and the first birds (s50: no cave since D78); the dawn chorus starts thin at First light and swells to Sunrise.
 */
export const BED: Record<StopId, Partial<Levels>> = {
  golden: { 'cove-lap': 1 },
  // s34 (Task 16k): the meadow's first crickets under the lap and the breeze (reference book §11: they start at sunset)
  sunset: { 'cove-lap': 0.55, 'ridge-wind': 0.35, 'cove-evening': 0.3 },
  dusk: { 'cove-lap': 0.5, 'cove-evening': 0.8 },
  // s43b (owner: "loud waves coming and going and we see nothing"): the water is mirror-calm there, so a soft lap with
  // only a trace of the open swell, and the night air beginning (was { 'open-sea': 1 })
  bluehour: { 'cove-lap': 0.5, 'open-sea': 0.18, 'night-air': 0.25 },
  night: { 'night-air': 0.55 },
  midnight: { 'ridge-wind': 1, 'night-air': 0.35 },
  // s50: the cave is gone (D78) but its loop played at full through move 4's Before dawn light. Up on the high ground
  // before dawn: the night air thinning, a breeze, the first birds (reference book §11: the chorus starts before sunrise)
  beforedawn: { 'night-air': 0.45, 'ridge-wind': 1, 'dawn-chorus': 0.15 },
  firstlight: { 'cove-lap': 0.6, 'dawn-chorus': 0.3 },
  sunrise: { 'cove-lap': 0.7, 'dawn-chorus': 1 },
};

/**
 * s62 (Stage 3 spec §4.8): the bed is two beds. The place bed (the cove's lap, the open sea, the ridge's wind; the falls
 * by distance) follows where the eye is; the hour bed (the crickets of sunset and dusk, the night air, the dawn chorus)
 * follows the hour shown. With the hour at home both read the same pair, so every level is today's.
 */
export const HOUR_LOOPS: ReadonlySet<LoopId> = new Set<LoopId>(['cove-evening', 'night-air', 'dawn-chorus']);

/** The wind loop follows the force (book §11: heard on the ridge, hardly at all in the calm cove): full from force 3. */
export const windLevel = (beaufort: number): number => Math.min(1, Math.max(0, beaufort / 3));

/** The falls' foot in three.js axes, the sound's source (the pool where the lower tier lands). */
export const FALLS_AT: Vec3 = (() => {
  const p = fallsLayout().pool;
  return toThree([p.x, p.y, 0.5]);
})();

/** At this distance the falls play at full level (about Night's own camera); nearer is capped at 1.3×. */
export const FALLS_REF_M = 80;
/** Past FALLS_GONE_M the falls are silent; they fade out from FALLS_FADE_M. */
export const FALLS_FADE_M = 150;
export const FALLS_GONE_M = 280;

/** The falls' level from the eye's distance: 1/distance (sound pressure), faded to nothing far off. Pure. */
export function fallsNear(eye: Vec3): number {
  const d = Math.hypot(eye[0] - FALLS_AT[0], eye[1] - FALLS_AT[1], eye[2] - FALLS_AT[2]);
  const inv = Math.min(1.3, FALLS_REF_M / Math.max(d, 1));
  const t = Math.min(1, Math.max(0, (FALLS_GONE_M - d) / (FALLS_GONE_M - FALLS_FADE_M)));
  return inv * t * t * (3 - 2 * t);
}

/** −1 (left) … 1 (right): where the falls sit across the view (coast yaw: forward (sin, cos), right (cos, −sin)). */
export function fallsPan(eye: Vec3, yawDeg: number): number {
  const dx = FALLS_AT[0] - eye[0];
  const dy = -(FALLS_AT[2] - eye[2]); // three.js z = −coast y
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return 0;
  const y = (yawDeg * Math.PI) / 180;
  return ((dx * Math.cos(y) - dy * Math.sin(y)) / len) * 0.7;
}

/**
 * The cove's water is louder near it: full with the eye at the water (Golden, First light), about half from Dusk's
 * headland 28 m up. Pure.
 */
export const shoreNear = (eyeHeight: number): number => Math.min(1, Math.max(0.45, 1 - eyeHeight / 55));

export interface MixInput {
  a: StopId;
  b: StopId;
  /** how far the hour has turned from a to b (timeline `hourWeight`) */
  w: number;
  /** s62: the hour shown, when it is not the place's own (the hour bed reads it); absent: a, b, w */
  hour?: { a: StopId; b: StopId; w: number };
  beaufort: number;
  /** three.js axes */
  eye: Vec3;
  /** Sunset's gust now, 0..1, already weighted by how much of Sunset this frame is (Task 16k) */
  gust?: number;
  /** s50: the camera's speed, m/s (the flight's crossings reach 300-400 m/s) */
  speed?: number;
}

/**
 * s50: air rushing past as the camera flies (move 3 crossed 1.9 km at up to 400 m/s, 60 m up, in silence: Night's wind
 * is force 0). Nothing at a rest or a glide (under RUSH_FROM m/s), RUSH_MAX on the wind loop from RUSH_FULL m/s. Pure.
 */
export const RUSH_FROM = 30;
export const RUSH_FULL = 300;
export const RUSH_MAX = 0.4;
export function rush(speed: number): number {
  const t = Math.min(1, Math.max(0, (speed - RUSH_FROM) / (RUSH_FULL - RUSH_FROM)));
  return RUSH_MAX * t * t * (3 - 2 * t);
}

/** How much a full gust adds to the wind loop. */
export const GUST_SWELL = 0.55;

/** Every loop's level, 0..~1.3, for this frame. Pure. */
export function mix({ a, b, w, hour, beaufort, eye, gust = 0, speed = 0 }: MixInput): Levels {
  const out = Object.fromEntries(LOOPS.map((id) => [id, 0])) as Levels;
  const h = hour ?? { a, b, w };
  for (const id of LOOPS) {
    const [pa, pb, pw] = HOUR_LOOPS.has(id) ? [h.a, h.b, h.w] : [a, b, w];
    out[id] = (BED[pa][id] ?? 0) * (1 - pw) + (BED[pb][id] ?? 0) * pw;
  }
  out['ridge-wind'] *= windLevel(beaufort);
  // a gust is heard as the wind rising for its few seconds (spec §4.5's cue)
  out['ridge-wind'] += GUST_SWELL * gust;
  out['ridge-wind'] += rush(speed);
  out['cove-lap'] *= shoreNear(eye[1]);
  out.falls = fallsNear(eye);
  return out;
}
