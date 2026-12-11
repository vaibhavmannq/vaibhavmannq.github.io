/**
 * What a press on the world does at a rest (s64, Stage 3 spec §4.3, `?hd`, for the owner's phone round):
 * - `a` (default): the world looks around as before; the hour is on the bar and the wheel (overlay/hourUi.ts).
 * - `b`: one finger, or the left button, turns the hour; two fingers, or the right button, look around.
 * - `c`: a plain drag looks around; press and hold (HOLD_MS, still) and then drag turns the hour; Shift + drag at once.
 * `hold` means: wait; if the press stays still for HOLD_MS it turns the hour, if it moves first it looks.
 */
export type HourGesture = 'a' | 'b' | 'c';

/** ms a press must stay still before a drag turns the hour (option c) */
export const HOLD_MS = 350;

/** Hours a drag across the whole width of the screen turns (options b and c). */
export const HOURS_PER_WIDTH = 4;

export const hourGestureFrom = (v: string | null): HourGesture => (v === 'b' || v === 'c' ? v : 'a');

export interface Press {
  touch: boolean;
  /** the mouse button (0 left, 2 right) */
  button: number;
  shift: boolean;
  /** fingers on the world, this one included */
  fingers: number;
}

export function pressKind(hd: HourGesture, p: Press): 'look' | 'hour' | 'hold' {
  if (hd === 'b') return (p.touch ? p.fingers >= 2 : p.button === 2) ? 'look' : 'hour';
  if (hd === 'c') {
    if (!p.touch && p.shift) return 'hour';
    return p.touch && p.fingers >= 2 ? 'look' : 'hold';
  }
  return 'look';
}
