/**
 * `?walk=ride`: the walk inside the whole Coast, with no cut on either side (owner, on the two shown one after the other:
 * "the transition was drastic"). The ride from the cove keeps Sunset's light and settles into the walk's first view; Go on
 * lifts the visitor off the shore from wherever they stand, through the opening, and the evening the ride in no longer
 * spends falls on the way to the falls. Pure numbers (tests/unit/walkJoin.test.ts).
 */

import type { Pose } from '../journey/camera';
import { SHOTS } from '../journey/shots';
import type { Vec3 } from '../journey/types';
import { clamp01, lerp, smootherstep, smoothstep } from '../shared/math';
import { bearingAt, fovAt, leanAt, OPENING_SQUARE_DEG, pitchAt, turn, yawAt } from './path';

/** The rest the walk takes the place of (scenes.ts: 2 is the arch). */
export const JOIN_REST = 2;
/** The hour it holds (STOP_IDS: 1 Sunset), and the falls' (4 Night). */
export const HELD_HOUR = 1;
const NIGHT_HOUR = 4;

/** Metres of path over which the ride's camera becomes the walk's on the way in. */
export const IN_M = 75;
/** Metres of path from the rest to the middle of the opening: the way out is measured in this (1 = under the span). */
export const TO_ROCK_M = 178.4;

/** The hour shown for the journey's own hour `own` (0..8), up to the walk: from the cove on, Sunset waits. */
export const rideInHour = (own: number): number => (own > HELD_HOUR ? HELD_HOUR : own);

/** The evening of the way out, as shares of the path from the arch to the falls: it begins under the span and is over
 * just before the falls. */
const EVENING = { from: 0.07, to: 0.95 } as const;

/**
 * The hour shown on the way from the walk to the falls, `share` of the path flown: all of the evening the ride in left
 * out, spread over the crossing. (On the journey's own clock it all fell in four of the twenty seconds.)
 */
export function rideOutHour(share: number): number {
  const x = clamp01((share - EVENING.from) / (EVENING.to - EVENING.from));
  return HELD_HOUR + (NIGHT_HOUR - HELD_HOUR) * lerp(x, smoothstep(0, 1, x), 0.35);
}

/** How much of the camera is the walk's with the ride in `toGo` metres short of it: 0..1. */
export const joinWeight = (toGo: number): number => 1 - smootherstep(Math.min(1, Math.max(0, toGo) / IN_M));

/** How far past the opening (1 = the rest's distance from it) the camera is back on the ride's own path. */
const SWING = 1.7;
/** Standing this far (degrees) from the line square through the rock the way out begins to bend toward that line, and
 * follows it from the second on: any nearer the side and the rock's thickness would close the opening on the camera. */
const BEND_DEG = [32, 44] as const;

/** How much the way out bends to go through square, from where the visitor stood: 0 (straight ahead) .. 1. */
export const bendFrom = (along: number): number =>
  smoothstep(BEND_DEG[0], BEND_DEG[1], Math.abs(turn(OPENING_SQUARE_DEG, bearingAt(along))));

/**
 * The way out, `f` of the way from the rest to the opening: the share of the visitor's own place (as a step aside from
 * the ride's path) still in the camera's. The ride's path runs straight to the opening, so a share that falls evenly
 * draws a straight line from the visitor's feet to its middle: found in the arch, the sun stays in it. Past the rock it
 * swings wide and eases back onto the path. `bend` 1: an easing curve that is on the path before the rock.
 */
export function asideAt(f: number, bend: number): number {
  const straight = f <= 1 ? 1 - f : f >= 1 + SWING ? 0 : -(f - 1) * (1 - (f - 1) / SWING) ** 2;
  const curve = f >= 1 ? 0 : (1 - f) ** 2;
  return lerp(straight, curve, bend);
}

/** The way out: how much of the gaze is still set on the opening, let go over the turn after the rock. */
export const gazeAt = (f: number): number => 1 - smootherstep((f - 0.7) / 1.3);
/** The way out: how much of the walk's lens and lift is left; the ride's wider lens is in before the rock. */
export const lensAt = (f: number): number => 1 - smootherstep(f / 0.85);
/** The way out: how far the gaze has come from the walk's lean toward the sun onto the opening itself. */
export const aimAt = (f: number): number => smootherstep(clamp01(f / 0.45));

const SUN_AZIMUTH = SHOTS.sunset.sun_az;
/** A hand's height more over the lantern, which lies right in the way. */
const OVER_LANTERN_M = 0.25;

/** Where the visitor stood when they left, and where the ride's own camera waited (three.js axes). */
export interface Leaving {
  along: number;
  from: Vec3;
  rode: Vec3;
  aspect: number;
}

/**
 * The way out: turns the ride's `pose` into the camera's, `f` of the way from the rest to the opening. At f = 0 it is
 * the walk's own view in every part, the roll too (the ride leans a little toward the pointer where it waits).
 */
export function outPose(pose: Pose, f: number, { along, from, rode, aspect }: Leaving): void {
  const bend = bendFrom(along);
  const aside = asideAt(f, bend);
  pose.position = pose.position.map((v, i) => v + ((from[i] as number) - (rode[i] as number)) * aside) as Vec3;
  pose.position[1] += OVER_LANTERN_M * smoothstep(0, 0.02, f) * Math.max(0, 1 - f);
  const through = bearingAt(along) + turn(bearingAt(along), OPENING_SQUARE_DEG) * bend;
  const seen = yawAt(along, SUN_AZIMUTH, leanAt(aspect));
  const yaw = seen + turn(seen, through) * aimAt(f);
  pose.yaw = yaw - turn(pose.yaw, yaw) * (1 - gazeAt(f));
  const lens = lensAt(f);
  pose.pitch = lerp(pose.pitch, pitchAt(aspect), lens);
  pose.fov = lerp(pose.fov, fovAt(aspect), lens);
  pose.roll = lerp(pose.roll ?? 0, 0, lens);
}
