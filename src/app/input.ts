/**
 * The visitor's hands on the flight (spec 2026-12-10 T1; C8's last piece, moved out of boot.ts unchanged): where the
 * pointer is (it steers the wind, lights the lantern, stirs the plankton), a finger on the water, and in a move the
 * wind's steer: the arrows drift it, a finger or the pointer sets it, a tilted phone turns it; holding (a button, two
 * fingers, Space) gusts. A steer is kept when its source goes away and eased home over ~15 s, so the camera never
 * jumps back to the path (owner, D90: "jerks back to the original path").
 *
 * The tilt (G5): it steers only while its last reading is under TILT_FRESH_MS old and no pointer has moved since; the
 * first reading of a move is its baseline (and a finger lifting sets a new one); iOS asks permission on the first Go
 * on (a gesture); a denial means no tilt.
 */

/** seconds: a released steer eases home with this time constant (~15 s to near the path) */
export const WIND_HOME_S = 5;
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
  e.target instanceof Element && e.target.closest('button, a[href], input, select, textarea, [role="button"]') !== null;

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
}

export interface Input {
  /** the pointer (a mouse or pen), −1..1 each (x right, y up); `pointerSeen` false when it left or never came */
  readonly pointer: [number, number];
  readonly pointerSeen: boolean;
  /** a finger down on the world (−1..1 each), null when none */
  readonly touchAt: [number, number] | null;
  /** held: in a move the wind gusts */
  readonly holding: boolean;
  /** Once a frame: the wind's steer (−1..1 each), `nowMs` the frame's clock (performance.now). */
  steer(dtS: number, nowMs: number): [number, number];
  /** at a rest: the held steer and the tilt's baseline start again with the next move */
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
  // each held arrow drifts its axis; released it stays
  const keys = { left: false, right: false, up: false, down: false };
  const axis: [number, number] = [0, 0];
  // the steer as last set: kept when its source goes away, eased home over WIND_HOME_S
  const held: [number, number] = [0, 0];
  const tilt = tiltState();
  // fingers down now: one finger steers, two gust
  const touches = new Set<number>();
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
      if (event.pointerType === 'touch') {
        touchAt = fromClient(event.clientX, event.clientY);
        touches.add(event.pointerId);
      }
      if (host.isControl(event) || !host.moving()) return;
      holding = event.pointerType !== 'touch' || touches.size >= 2;
      if (event.pointerType === 'touch' && !finger) finger = fromClient(event.clientX, event.clientY);
    },
    { passive: true },
  );
  for (const type of ['pointerup', 'pointercancel'] as const)
    window.addEventListener(
      type,
      (event) => {
        if (event.pointerType === 'touch') touchAt = null;
        touches.delete(event.pointerId);
        if (event.pointerType === 'touch' && touches.size > 0) {
          holding = false;
          return;
        }
        holding = false;
        finger = null;
        tilt.base = tilt.gamma;
      },
      { passive: true },
    );
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!host.active()) return;
    // a focused control takes its own Enter and Space (Enter on the end card's link restarted the flight)
    if ((e.code === 'Enter' || e.code === 'Space') && host.isControl(e)) return;
    // in a move the arrows steer
    if (host.moving() && e.code.startsWith('Arrow')) {
      e.preventDefault();
      if (e.code === 'ArrowLeft') keys.left = true;
      if (e.code === 'ArrowRight') keys.right = true;
      if (e.code === 'ArrowUp') keys.up = true;
      if (e.code === 'ArrowDown') keys.down = true;
      return;
    }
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
    if (e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'ArrowRight') keys.right = false;
    if (e.code === 'ArrowUp') keys.up = false;
    if (e.code === 'ArrowDown') keys.down = false;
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
    steer(dtS, nowMs) {
      const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const ky = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
      let src: [number, number] | null = null;
      if (kx || ky) {
        axis[0] = Math.max(-1, Math.min(1, held[0] + kx * 0.8 * dtS));
        axis[1] = Math.max(-1, Math.min(1, held[1] + ky * 0.8 * dtS));
        src = [axis[0], axis[1]];
      } else if (finger) src = [finger[0], finger[1]];
      else if (pointerSeen) src = [pointer[0], pointer[1]];
      else {
        const t = tiltSteer(tilt, nowMs);
        if (t !== null) src = [t, held[1]];
      }
      if (src) {
        held[0] = src[0];
        held[1] = src[1];
      } else {
        const k = Math.exp(-dtS / WIND_HOME_S);
        held[0] *= k;
        held[1] *= k;
      }
      return [held[0], held[1]];
    },
    atRest() {
      axis[0] = 0;
      axis[1] = 0;
      held[0] = 0;
      held[1] = 0;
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
