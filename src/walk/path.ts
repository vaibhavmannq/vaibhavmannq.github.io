/**
 * The walk's maths (`?walk`): where the visitor stands on the shore, where they look, and how far the sun is into the
 * rock's opening. Pure numbers, no three.js and no page, so tests/unit/walkPath.test.ts can check every claim.
 *
 * The idea in one line: the sun is so far away that walking does not change its direction, but the rock is near, so
 * walking slides the rock across the sun. "The rock never moved. Only you did."
 *
 * Two words used throughout:
 * - `along`: metres walked from the shore's right-hand end, growing to the LEFT (the way that brings the sun in).
 * - `bearing`: the compass direction from the eye to the opening, in degrees (0 = north, out to sea; positive = east).
 */
import { fovFor } from '../journey/camera';
import type { Vec3 } from '../journey/types';
import { clamp01, lerp, smoothstep } from '../shared/math';

const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** The turn from direction `from` to direction `to`, the short way round: −180..180 degrees, positive = to the right. */
export const turn = (from: number, to: number): number => ((((to - from) % 360) + 540) % 360) - 180;

// ---------------------------------------------------------------------------------------------------------------------
// The rock. Measured from the mesh itself (public/world/stops/headland/arch.bin); the unit test measures it again.
// ---------------------------------------------------------------------------------------------------------------------

/** The middle of the arch's opening, coast metres (x east, y north). */
export const OPENING = { x: -1174.8, y: 1219.6 } as const;
/** Half the opening's width when you look squarely through it, metres. */
export const OPENING_HALF_M = 17.9;
/** The bearing that looks squarely through it, degrees. */
export const OPENING_SQUARE_DEG = -69;
/** Half the rock's thickness, front to back: seen from an angle it closes the opening from both sides, metres. */
export const ROCK_HALF_THICK_M = 6.2;
/** How far left of the opening's middle the big left pillar still hides the sun, degrees (seen from the shore). */
export const PILLAR_END_DEG = 17.5;

// ---------------------------------------------------------------------------------------------------------------------
// The shore: part of a circle around the opening, so the arch keeps its size and only what is BEHIND it slides.
// ---------------------------------------------------------------------------------------------------------------------

/** The eye's distance from the opening, metres (the arch rest's own distance). */
export const SHORE_RADIUS_M = 175;
/** The bearing at the right-hand end and at the left-hand end of the walk, degrees. */
export const RIGHT_END_DEG = -73;
export const LEFT_END_DEG = -21;
/** Where the visit opens: beside today's arch rest, the sun well to the right behind the stacks. */
export const START_DEG = -68;
/** Metres of shore for each degree of bearing. */
export const M_PER_DEG = rad(1) * SHORE_RADIUS_M;
/** The whole walk, metres. */
export const SHORE_M = (LEFT_END_DEG - RIGHT_END_DEG) * M_PER_DEG;
export const START_M = (START_DEG - RIGHT_END_DEG) * M_PER_DEG;
/** The eye over the water, metres. The arch rest's own height: low, so the light's road is long and the rock is tall. */
export const EYE_M = 0.62;

/** The bearing from the shore at `along` metres to the opening. */
export const bearingAt = (along: number): number => RIGHT_END_DEG + along / M_PER_DEG;

/** The eye at `along` metres, coast axes. */
export function eyeAt(along: number): Vec3 {
  const b = rad(bearingAt(along));
  return [OPENING.x - Math.sin(b) * SHORE_RADIUS_M, OPENING.y - Math.cos(b) * SHORE_RADIUS_M, EYE_M];
}

/** Where on the shore the sun stands exactly in the middle of the opening: the bearing to the rock IS the sun's. */
export const alongFor = (sunAzimuth: number): number => turn(RIGHT_END_DEG, sunAzimuth) * M_PER_DEG;

// ---------------------------------------------------------------------------------------------------------------------
// The alignment
// ---------------------------------------------------------------------------------------------------------------------

/** Half the angle the opening takes up in the view, degrees. Off to the side the rock's thickness narrows it. */
export function openingHalfDeg(bearing: number): number {
  const off = Math.abs(rad(turn(OPENING_SQUARE_DEG, bearing)));
  const half = OPENING_HALF_M * Math.cos(off) - ROCK_HALF_THICK_M * Math.sin(off);
  return deg(Math.atan(Math.max(0, half) / SHORE_RADIUS_M));
}

/** The alignment is full while the sun is this close to the opening's middle, as a share of its half-width... */
export const ALIGN_FULL = 0.16;
/** ...and none from here on: a little past 1, so the first light on the rock's edge already counts. */
export const ALIGN_NONE = 1.1;

/** How far the sun is into the opening from `along`: 0 (behind rock) .. 1 (in the middle), smooth all the way. */
export function alignmentAt(along: number, sunAzimuth: number): number {
  const bearing = bearingAt(along);
  const share = Math.abs(turn(bearing, sunAzimuth)) / Math.max(0.01, openingHalfDeg(bearing));
  return 1 - smoothstep(ALIGN_FULL, ALIGN_NONE, share);
}

/** Over this many degrees past the left pillar the sun comes clear again, over the open sea. */
const CLEAR_OVER_DEG = 2;

/** At the start the sun glints low between two of the stacks: this much of it shows, and it is gone this many metres on. */
export const GLINT = 0.55;
const GLINT_M = 9;

/** How much of the sun is not behind rock from `along`, 0..1: its first glint, in the opening, or past the left pillar. */
export function sunShownAt(along: number, sunAzimuth: number): number {
  const left = -turn(bearingAt(along), sunAzimuth);
  return Math.max(
    GLINT * (1 - smoothstep(0, GLINT_M, Math.abs(along - START_M))),
    alignmentAt(along, sunAzimuth),
    smoothstep(PILLAR_END_DEG - 0.5, PILLAR_END_DEG + CLEAR_OVER_DEG, left),
  );
}

export type SunPlace = 'stacks' | 'arch' | 'pillar' | 'open';

/** Where the sun stands, for words: right of the opening the stacks, then the arch, its left pillar, the open sea. */
export function sunPlaceAt(along: number, sunAzimuth: number): SunPlace {
  const bearing = bearingAt(along);
  const right = turn(bearing, sunAzimuth);
  const half = openingHalfDeg(bearing);
  if (right > half) return 'stacks';
  if (right >= -half) return 'arch';
  return right >= -PILLAR_END_DEG ? 'pillar' : 'open';
}

// ---------------------------------------------------------------------------------------------------------------------
// The gaze
// ---------------------------------------------------------------------------------------------------------------------

/** The lens, mm on 36 mm film (the arch rest's). */
export const LENS_MM = 24;
/** How far the gaze is lifted, degrees: enough for the rock's crown on a wide screen; on an upright phone more, or the
 * lower half of the picture is only dark water. */
export const PITCH_DEG = 5;
export const PITCH_PORTRAIT_DEG = 9;
/**
 * How far the gaze leans from the opening toward the sun, 0..1. At 0 the arch is nailed to the middle and only the sky
 * moves; at 1 the sun is nailed and the arch moves. Between, both move a little: the arch drifts in as the sun slides
 * behind it, and they meet in the middle.
 */
export const LEAN = 0.36;
/**
 * On an upright phone the picture is only about 20 degrees wide to each side, and the walk opens with the sun 28 degrees
 * from the arch. Leaning further there, with a slightly wider lens, keeps both in the first picture: the visitor has to
 * see what is in the wrong place before "Walk" means anything.
 */
export const LEAN_PORTRAIT = 0.48;
export const WIDER_PORTRAIT_DEG = 6;
/** 0 on a wide screen, 1 on an upright phone, for a screen of this shape. */
const upright = (aspect: number): number => smoothstep(1, 0.6, aspect);
export const leanAt = (aspect: number): number => lerp(LEAN, LEAN_PORTRAIT, upright(aspect));
/** The lean fades in with the sun's distance, so the gaze is slowest just where the two meet (degrees). */
export const LEAN_EASE_DEG = 12;

/** Which way the visitor looks from `along`, degrees, with the gaze leaning toward the sun by `lean`. */
export function yawAt(along: number, sunAzimuth: number, lean = LEAN): number {
  const bearing = bearingAt(along);
  const toSun = turn(bearing, sunAzimuth);
  return bearing + lean * toSun * smoothstep(0, LEAN_EASE_DEG, Math.abs(toSun));
}

export const pitchAt = (aspect: number): number => lerp(PITCH_DEG, PITCH_PORTRAIT_DEG, upright(aspect));

/** The vertical field of view on a screen of this shape, degrees (the journey's own lens rule, wider when upright). */
export const fovAt = (aspect: number): number => fovFor(LENS_MM, aspect) + WIDER_PORTRAIT_DEG * upright(aspect);

/** Metres walked for each pixel dragged, so the sun stays under the finger that pulls it. */
export function metresPerPixel(viewHeightPx: number, fovDeg: number, lean = LEAN): number {
  const focalPx = viewHeightPx / 2 / Math.tan(rad(fovDeg) / 2);
  return SHORE_RADIUS_M / Math.max(1, focalPx) / (1 - lean);
}

// ---------------------------------------------------------------------------------------------------------------------
// The movement
// ---------------------------------------------------------------------------------------------------------------------

/** The last metres before either end, where walking gets harder and harder instead of hitting a wall. */
export const SOFT_END_M = 12;
/** How far past an end the hand may still pull (metres it must give back before the walk turns round). */
const PAST_END_M = 2 * SOFT_END_M;

/** The share of each step left when the sun is right in the opening: the walk lingers there, and never sticks. */
export const LINGER = 0.45;
export const lingerAt = (alignment: number): number => lerp(1, LINGER, alignment);

/** Keeps what the hand asks for within reach of the shore. */
export const clampAsk = (ask: number): number => Math.min(SHORE_M + PAST_END_M, Math.max(-PAST_END_M, ask));

/**
 * Where asking for `ask` metres really takes the visitor: the same place along most of the shore; in the last
 * SOFT_END_M each metre asked gives less, and the end is never passed. Smooth, and it never springs back.
 */
export function softEnd(ask: number): number {
  const near = (past: number) => SOFT_END_M * (1 - Math.exp(-past / SOFT_END_M));
  if (ask < SOFT_END_M) return SOFT_END_M - near(SOFT_END_M - ask);
  const last = SHORE_M - SOFT_END_M;
  return ask > last ? last + near(ask - last) : ask;
}

/** The other way round: what to ask for to stand at `along` (the slider sets a place, not a push). */
export function askFor(along: number): number {
  const far = (gone: number) => -SOFT_END_M * Math.log(Math.max(1e-6, 1 - gone / SOFT_END_M));
  if (along < SOFT_END_M) return clampAsk(SOFT_END_M - far(SOFT_END_M - along));
  const last = SHORE_M - SOFT_END_M;
  return along > last ? clampAsk(last + far(along - last)) : along;
}

export interface Glide {
  at: number;
  /** metres per second */
  speed: number;
}

/**
 * One frame of following `goal` like a weight on a damped spring that never overshoots (critical damping, solved
 * exactly, so 30 and 120 frames a second walk the same). `lagS`: about how far behind the goal it runs, seconds.
 */
export function follow(g: Glide, goal: number, lagS: number, dtS: number): Glide {
  const k = 2 / Math.max(1e-4, lagS);
  const gap = g.at - goal;
  const push = (g.speed + k * gap) * dtS;
  const fade = Math.exp(-k * dtS);
  return { at: goal + (gap + push) * fade, speed: (g.speed - k * push) * fade };
}

/** The highest the head rises over a step, metres, and steps per second. */
export const BOB_M = 0.014;
export const BOB_HZ = 1.15;
/** At this speed (m/s) the bob is full; standing still there is none. */
const BOB_FULL_SPEED = 5;

/** The head's rise and fall while walking, metres; only ever up, so it never brings the eye nearer the water. */
export const bobAt = (timeS: number, speed: number): number =>
  BOB_M * clamp01(Math.abs(speed) / BOB_FULL_SPEED) * lerp(0, 1, 0.5 - 0.5 * Math.cos(2 * Math.PI * BOB_HZ * timeS));
