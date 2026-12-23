/**
 * The visitor's hands on the flight (moved out of boot.ts in s62; s63: back to the s51 ride the owner liked, no wind):
 * where the pointer is (it nudges the camera a few metres, lights the lantern, stirs the plankton), a finger on the
 * water, and in a move a little steer (a finger, a tilted phone or the pointer; the flight eases it, flight.ts);
 * holding (a button, a finger, Space) slows the move to a quarter. Arrows and Enter go on and back.
 *
 * The tilt (G5, kept): it steers only while its last reading is under TILT_FRESH_MS old and no pointer has moved since;
 * the first reading of a move is its baseline (and a finger lifting sets a new one); iOS asks permission on the first
 * Go on (a gesture); a denial means no tilt.
 */

import { cardOpen } from '../overlay/projectCard';

/** ms: a tilt reading older than this steers nothing (the sensor stopped, or the page lost it) */
export const TILT_FRESH_MS = 500;
/** degrees: a hand's tremble steers nothing */
export const TILT_DEAD = 5;
/** degrees past the dead zone for a full steer */
export const TILT_FULL = 25;

export interface TiltState {
  /** the last reading (degrees, left/right tilt) and when it came (ms), null before any */
  gamma: number | null;
  at: number;
  /** the reading the steer is measured from (null: the next reading becomes it) */
  base: number | null;
  /** a pointer (mouse or pen) moved after the last reading: the pointer steers, not the tilt */
  pointerSince: boolean;
  /** the visitor said no to the sensor (iOS), or it is not there */
  denied: boolean;
}

export function tiltState(): TiltState {
  return { gamma: null, at: 0, base: null, pointerSince: false, denied: false };
}

/** Pure (G5): the tilt's steer across (−1..1) now, or null when the tilt does not steer. Sets the baseline on the first
 * reading it uses. */
export function tiltSteer(t: TiltState, nowMs: number): number | null {
  if (t.denied || t.gamma === null || t.pointerSince || nowMs - t.at > TILT_FRESH_MS) return null;
  if (t.base === null) t.base = t.gamma;
  const dg = t.gamma - t.base;
  if (Math.abs(dg) <= TILT_DEAD) return null;
  return Math.sign(dg) * Math.min(1, (Math.abs(dg) - TILT_DEAD) / TILT_FULL);
}

/** A control of its own (the buttons, the end card's link): its press and its Enter are its own, not the world's. */
export const isControl = (e: Event): boolean =>
  e.target instanceof Element &&
  e.target.closest('button, a[href], input, select, textarea, [role="button"], [role="slider"]') !== null;

/** What the input needs from the page: the flight's state and its controls. */
export interface InputHost {
  isControl(e: Event): boolean;
  /** the flight (or the stills walk) is there to take keys */
  active(): boolean;
  /** the flight is in a move */
  moving(): boolean;
  goOn(): void;
  back(): void;
  pause(): void;
  /** ← and → belong to the place just now (the walk): they neither go on nor back */
  arrowsTaken?(): boolean;
}

export interface Input {
  /** the pointer (a mouse or pen), −1..1 each (x right, y up); `pointerSeen` false when it left or never came */
  readonly pointer: [number, number];
  readonly pointerSeen: boolean;
  /** a finger down on the world (−1..1 each), null when none */
  readonly touchAt: [number, number] | null;
  /** held: in a move the flight slows to a quarter */
  readonly holding: boolean;
  /** Once a frame: the steer (−1..1 each; s51: y at 0.6), `nowMs` the frame's clock (performance.now). */
  steer(nowMs: number): [number, number];
  /** at a rest: the tilt's baseline starts again with the next move */
  atRest(): void;
  /** on the visitor's first gesture (Go on): iOS asks for the tilt sensor here (a denial turns the tilt off) */
  askTilt(): void;
}

const fromClient = (x: number, y: number): [number, number] => [
  (x / Math.max(1, window.innerWidth)) * 2 - 1,
  1 - (y / Math.max(1, window.innerHeight)) * 2,
];

export function createInput(host: InputHost): Input {
  const pointer: [number, number] = [0, 0];
  let pointerSeen = false;
  let touchAt: [number, number] | null = null;
  let holding = false;
  const tilt = tiltState();
  let finger: [number, number] | null = null;
  let asked = false;

  window.addEventListener(
    'pointermove',
    (event) => {
      const [x, y] = fromClient(event.clientX, event.clientY);
      // a finger on the water stirs it while it is down (plan M4 Task 1); it never moves the parallax
      if (event.pointerType === 'touch') {
        if (touchAt) touchAt = [x, y];
        if (finger) finger = [x, y];
        return;
      }
      pointer[0] = x;
      pointer[1] = y;
      pointerSeen = true;
      tilt.pointerSince = true;
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => {
    pointer[0] = 0;
    pointer[1] = 0;
    pointerSeen = false;
  });
  window.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType === 'touch') touchAt = fromClient(event.clientX, event.clientY);
      if (host.isControl(event) || !host.moving()) return;
      holding = true;
      if (event.pointerType === 'touch') finger = fromClient(event.clientX, event.clientY);
    },
    { passive: true },
  );
  for (const type of ['pointerup', 'pointercancel'] as const)
    window.addEventListener(
      type,
      (event) => {
        if (event.pointerType === 'touch') touchAt = null;
        holding = false;
        finger = null;
        tilt.base = tilt.gamma;
      },
      { passive: true },
    );
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // behind an open card the world takes no keys (Esc closes the card, not the flight)
    if (!host.active() || cardOpen()) return;
    // a focused control takes its own Enter and Space (Enter on the end card's link restarted the flight)
    if ((e.code === 'Enter' || e.code === 'Space') && host.isControl(e)) return;
    // s64: the hour's keys (overlay/hourUi.ts): Shift + ← / → anywhere, and every arrow on the focused hour bar
    const arrow = e.code.startsWith('Arrow');
    if (arrow && host.arrowsTaken?.()) return;
    if (arrow && (e.shiftKey || (e.target instanceof Element && e.target.closest('[role="slider"]')))) return;
    if (e.code === 'Space' && host.moving()) {
      e.preventDefault();
      if (!e.repeat) holding = true;
      return;
    }
    if (e.code === 'ArrowRight' || e.code === 'Enter' || e.code === 'Space') {
      if (e.repeat) return;
      e.preventDefault();
      host.goOn();
    } else if (e.code === 'ArrowLeft') {
      if (e.repeat) return;
      e.preventDefault();
      host.back();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (e.repeat) return;
      host.pause();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') holding = false;
  });
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma === null) return;
    tilt.gamma = e.gamma;
    tilt.at = performance.now();
    tilt.pointerSince = false;
  });

  return {
    pointer,
    get pointerSeen() {
      return pointerSeen;
    },
    get touchAt() {
      return touchAt;
    },
    get holding() {
      return holding;
    },
    steer(nowMs) {
      // s51: a finger, else the tilt, else the pointer; y at 0.6 (the flight eases it and keeps it to a few metres)
      if (finger) return [finger[0], finger[1] * 0.6];
      const t = tiltSteer(tilt, nowMs);
      if (t !== null) return [t, 0];
      return pointerSeen ? [pointer[0], pointer[1] * 0.6] : [0, 0];
    },
    atRest() {
      tilt.base = null;
    },
    askTilt() {
      if (asked) return;
      asked = true;
      // iOS 13+: the sensor needs the visitor's yes, asked inside a gesture
      const D = (globalThis as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } })
        .DeviceOrientationEvent;
      if (typeof D?.requestPermission !== 'function') return;
      D.requestPermission()
        .then((answer) => {
          if (answer !== 'granted') tilt.denied = true;
        })
        .catch(() => {
          tilt.denied = true;
        });
    },
  };
}
