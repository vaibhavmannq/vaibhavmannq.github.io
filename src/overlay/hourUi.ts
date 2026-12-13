/**
 * The hour bar (s64, Stage 3 spec §4.3 option a, T7-T8, T11): at a rest the page dots open into a thin track with a
 * tick per named hour the place offers and a thumb (a sun, or a moon at night). Drag the thumb or anywhere on the bar,
 * tap a tick, turn the wheel (or swipe a trackpad) over the world, or with the keys: ← / → (↑ / ↓) on the focused bar,
 * Home and End, and Shift + ← / → anywhere at a rest. The bar is outside `#world`, so look-around and tap-to-go-on are
 * untouched. Events only store the wanted hour; `frame` moves the dial once per animation frame (§5.3).
 *
 * When the flight leaves the rest (Go on, Back, Fly again, by any input) the hour eases home over at most 1 s while the
 * move's first second is still slow (§4.2); under reduced motion too (light, not motion, as stay's drift, §4.7).
 *
 * The dial itself is pure (`journey/hourDial.ts`). An hour is offered once its sky is decoded and its parts have joined
 * (`readyFor`); the track past the ready edge is dim and the bar `aria-busy` (§4.5).
 *
 * On release the hour settles on the nearest named hour (owner, D104). `?hr=all` offers every hour at every rest (review
 * and sheet tools only).
 *
 * Stay (s65, T13, §4.7): a toggle beside the bar. On, the hour drifts by itself through the place's ready range and the
 * controls, the line and the cursor fade after a still moment (flightUi's idle); any input shows them again. The toggle,
 * Esc, a hand on the hour or the flight leaving ends it. `?stay=N` opens straight into stay at rest N. TEMP for the
 * owner's pick: `?sp=4|6|9` minutes for a whole day of hours (default 6: 40 s an hour) and `?st=a|b|c` at the range's
 * end (a veil back to the start, run back, hold).
 */
import {
  type Dial,
  type DriftEnd,
  dialFor,
  drag,
  driftEnded,
  driftFrom,
  goHome,
  hasDial,
  isHome,
  keyStep,
  offersHour,
  openAt,
  type Release,
  release,
  setReady,
  startDrift,
  stepDial,
  stepDrift,
} from '../journey/hourDial';
import { HOUR_WORDS, hourSentence, hourText } from '../journey/scenes';

/** The hours a moon marks the thumb (night, midnight, before dawn). */
const MOON_HOURS = new Set([4, 5, 6]);

/** ms the hour's word stays after a drag (§4.3) */
export const WORD_MS = 1500;
/** px of wheel (or trackpad swipe) for one hour; ms without a wheel event that count as letting go */
export const WHEEL_PX_PER_HOUR = 260;
export const WHEEL_IDLE_MS = 160;

export interface HourAt {
  /** the rest the flight stands at, calm (camera still, no veil, the line shown) */
  rest: number;
  /** a link's hour to open the bar at (`?hour=`, a postcard's link), while the flight has not moved yet */
  open?: number;
}

export interface HourUi {
  /**
   * Once a frame: where the flight is (`null` in moves, fades and under the loader), and whether hour `h`'s sky and
   * parts are in. Returns the hour to show, or `null` when the hour is home (the journey's own hour, `whenOf`).
   */
  frame(dtS: number, at: HourAt | null, readyFor: (h: number) => boolean): number | null;
  /** The skies the rest wants kept (its range), or none: for the sky store's hold list. */
  wanted(): readonly number[];
  /** Where the hour is: the rest's own, another one (stay's slow drift too), or on its way under a hand or a spring. */
  state(): 'own' | 'away' | 'moving';
  /** Whether the bar at `rest` can open at a link's hour `h`. */
  offers(rest: number, h: number): boolean;
  /** A link's hour still waits for the hours between it and the rest's own (the caller holds it meanwhile). */
  opening(): boolean;
}

export function mountHourUi(parent: HTMLElement): HourUi {
  const q = new URLSearchParams(location.search);
  /** on release the hour settles on the nearest named hour (owner, D104: `?hs=b` over stay and flick) */
  const how: Release = 'nearest';
  const all = q.get('hr') === 'all';
  // TEMP s65 (T13): stay's pace and its end, for the owner's pick
  const minutes = ({ '4': 4, '6': 6, '9': 9 } as Record<string, number>)[q.get('sp') ?? ''] ?? 6;
  const rate = 9 / (minutes * 60);
  const end: DriftEnd = ({ b: 'bounce', c: 'hold' } as Record<string, DriftEnd>)[q.get('st') ?? ''] ?? 'veil';
  const stayAt = q.get('stay') === null ? -1 : Number(q.get('stay'));
  /** ms the veil takes to close (and again to open) at the range's end */
  const VEIL_MS = 1400;

  const bar = document.createElement('div');
  bar.className = 'hour-bar';
  bar.hidden = true;
  bar.tabIndex = 0;
  bar.setAttribute('role', 'slider');
  bar.setAttribute('aria-label', 'Time of day');
  bar.setAttribute('aria-describedby', 'hb-desc');
  bar.setAttribute('aria-orientation', 'horizontal');
  bar.setAttribute('aria-keyshortcuts', 'Shift+ArrowLeft Shift+ArrowRight');
  bar.innerHTML =
    '<div class="hb-track" aria-hidden="true"><div class="hb-ready"></div><div class="hb-ticks"></div>' +
    '<div class="hb-thumb"><span class="hb-word"></span></div></div>' +
    '<p id="hb-desc" class="hb-sr"></p>';
  // in the tab order right after Go on (§4.9)
  const nav = parent.querySelector('.flight-bar');
  if (nav) nav.after(bar);
  else parent.append(bar);
  // a pointer, wheel or Shift-arrow change is said once, after it settles (the focused slider's own are read by the
  // screen reader from its value text: no double speech)
  const live = document.createElement('p');
  live.className = 'hb-sr';
  live.setAttribute('aria-live', 'polite');
  parent.append(live);
  // stay: the toggle right after the bar in the tab order, and the veil for the range's end
  const stayBtn = document.createElement('button');
  stayBtn.type = 'button';
  stayBtn.className = 'hour-stay';
  stayBtn.hidden = true;
  stayBtn.setAttribute('aria-label', 'Stay'); // phones show the clock alone (world.css)
  stayBtn.setAttribute('aria-pressed', 'false');
  stayBtn.setAttribute('aria-keyshortcuts', 'Escape');
  stayBtn.innerHTML =
    '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/></svg><span>Stay</span>';
  bar.after(stayBtn);
  const veil = document.createElement('div');
  veil.className = 'stay-veil';
  veil.setAttribute('aria-hidden', 'true');
  parent.prepend(veil);
  const desc = bar.querySelector('#hb-desc') as HTMLElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const track = bar.querySelector('.hb-track') as HTMLElement;
  const ticks = bar.querySelector('.hb-ticks') as HTMLElement;
  const thumb = bar.querySelector('.hb-thumb') as HTMLElement;
  const word = bar.querySelector('.hb-word') as HTMLElement;
  const html = document.documentElement;

  let dial: Dial | null = null;
  let rest = -1;
  /** the wanted hour from an event, applied at the next frame (NaN: none) */
  let want = Number.NaN;
  let letGo = false;
  /** named-hour steps asked since the last frame (two quick presses are two steps) */
  let keySteps = 0;
  let jump: number | null = null;
  let pointerId: number | null = null;
  let wheelAt = 0;
  let wheelH = 0;
  let wordUntil = 0;
  let staying = false;
  /** asked from an event, applied at the next frame */
  let stayWant: boolean | null = null;
  let stayOpened = false;
  /** when the veil began closing (0: none) */
  let veilAt = 0;
  const setStaying = (on: boolean) => {
    if (on === staying) return;
    staying = on;
    stayBtn.setAttribute('aria-pressed', String(on));
    html.classList.toggle('is-staying', on);
    veilAt = 0;
    veil.classList.remove('is-on');
  };
  stayBtn.addEventListener('click', () => {
    stayWant = !staying;
  });
  window.addEventListener('keydown', (e) => {
    if (staying && e.code === 'Escape') stayWant = false;
  });
  /** a link's hour waiting to open (NaN: none) */
  let openH = Number.NaN;
  let shownWord = -1;
  let shownX = '';
  let shownReady = '';
  let shownVal = -1;
  let showing = false;
  /** the change in hand came from a pointer, the wheel or Shift + arrows: say it once it settles */
  let say = false;
  let lastMode: Dial['mode'] = 'rest';

  const span = () => (dial ? Math.max(1e-6, dial.hi - dial.lo) : 1);
  const hourAtX = (clientX: number) => {
    const r = track.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - r.left) / Math.max(1, r.width)));
    return (dial?.lo ?? 0) + f * span();
  };

  bar.addEventListener('pointerdown', (e) => {
    if (!dial || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pointerId = e.pointerId;
    bar.setPointerCapture(e.pointerId);
    want = hourAtX(e.clientX);
    letGo = false;
    say = true;
    wordUntil = Number.POSITIVE_INFINITY;
  });
  bar.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointerId) return;
    want = hourAtX(e.clientX);
  });
  const up = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    letGo = true;
    wordUntil = performance.now() + WORD_MS;
  };
  bar.addEventListener('pointerup', up);
  bar.addEventListener('pointercancel', up);
  bar.addEventListener('lostpointercapture', up);

  // the wheel or a trackpad's swipe over the world turns the hour at a rest (sideways or down = later)
  window.addEventListener(
    'wheel',
    (e) => {
      if (!dial || !showing || e.ctrlKey) return;
      const world = document.getElementById('world');
      if (!(world?.contains(e.target as Node) || bar.contains(e.target as Node))) return;
      const px = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
      const now = performance.now();
      if (now - wheelAt > WHEEL_IDLE_MS) wheelH = dial.h; // a new turn of the wheel starts from the hour shown
      wheelAt = now;
      wheelH = Math.min(dial.readyHi, Math.max(dial.readyLo, wheelH + (px * unit) / WHEEL_PX_PER_HOUR));
      want = wheelH;
      say = true;
      letGo = false;
      wordUntil = Number.POSITIVE_INFINITY;
    },
    { passive: true },
  );

  // keys: on the focused bar the slider's own; anywhere at a rest Shift + ← / → (app/input.ts leaves those alone)
  window.addEventListener('keydown', (e) => {
    if (!dial || !showing || e.metaKey || e.ctrlKey || e.altKey) return;
    const onBar = e.target === bar;
    const back = e.code === 'ArrowLeft' || (onBar && (e.code === 'ArrowDown' || e.code === 'PageDown'));
    const on = e.code === 'ArrowRight' || (onBar && (e.code === 'ArrowUp' || e.code === 'PageUp'));
    if ((back || on) && (onBar || e.shiftKey)) {
      e.preventDefault();
      keySteps += on ? 1 : -1;
    } else if (onBar && (e.code === 'Home' || e.code === 'End')) {
      e.preventDefault();
      jump = e.code === 'Home' ? dial.readyLo : dial.readyHi;
    } else return;
    say = !onBar;
    wordUntil = performance.now() + WORD_MS;
  });

  const setTicks = (d: Dial) => {
    let out = '';
    for (let k = d.lo; k <= d.hi; k++)
      out += `<i style="left:${(((k - d.lo) / span()) * 100).toFixed(3)}%"${k === d.own ? ' class="is-own"' : ''}></i>`;
    ticks.innerHTML = out;
  };

  const show = (on: boolean) => {
    if (on === showing) return;
    showing = on;
    bar.hidden = !on;
    stayBtn.hidden = !on;
    html.classList.toggle('has-hour-bar', on);
    if (!on && pointerId !== null) {
      pointerId = null;
      letGo = true;
    }
  };

  const paint = (d: Dial, now: number) => {
    const x = `${(((d.h - d.lo) / span()) * 100).toFixed(2)}%`;
    if (x !== shownX) {
      shownX = x;
      thumb.style.left = x;
    }
    const named = Math.round(d.h);
    if (named !== shownWord) {
      shownWord = named;
      word.textContent = HOUR_WORDS[named] ?? '';
      thumb.classList.toggle('is-moon', MOON_HOURS.has(named));
    }
    bar.classList.toggle('is-talking', now < wordUntil);
    // the value changes for assistive tech only when the named hour changes or the hour settles, never every frame
    const settled = d.mode === 'rest' && lastMode !== 'rest';
    lastMode = d.mode;
    if (named !== shownVal || settled) {
      shownVal = named;
      const text = hourText(rest, d.h);
      bar.setAttribute('aria-valuenow', d.h.toFixed(2));
      bar.setAttribute('aria-valuetext', text);
      desc.textContent = hourSentence(rest, named);
      if (settled && say) {
        live.textContent = text;
        say = false;
      }
    }
    const ready = `${d.readyLo}|${d.readyHi}`;
    if (ready !== shownReady) {
      shownReady = ready;
      track.style.setProperty('--ready-lo', `${(((d.readyLo - d.lo) / span()) * 100).toFixed(3)}%`);
      track.style.setProperty('--ready-hi', `${(((d.readyHi - d.lo) / span()) * 100).toFixed(3)}%`);
      if (d.readyLo > d.lo || d.readyHi < d.hi) bar.setAttribute('aria-busy', 'true');
      else bar.removeAttribute('aria-busy');
    }
  };

  return {
    frame(dtS, at, readyFor) {
      const now = performance.now();
      if (at && at.rest !== rest && (!dial || isHome(dial) || dial.mode !== 'home')) {
        // a new rest: a new dial at its own hour (a hour still easing home from the last rest finishes first)
        rest = at.rest;
        dial = hasDial(rest, all) ? dialFor(rest, all) : null;
        want = Number.NaN;
        letGo = false;
        keySteps = 0;
        jump = null;
        shownWord = shownVal = -1;
        shownX = shownReady = '';
        if (dial) {
          bar.setAttribute('aria-valuemin', String(dial.lo));
          bar.setAttribute('aria-valuemax', String(dial.hi));
          setTicks(dial);
          openH = at.open ?? Number.NaN;
        }
      }
      if (!at) openH = Number.NaN;
      if (!dial) {
        show(false);
        return null;
      }
      // stay: asked by the toggle or Esc, or `?stay=N` once the whole range is ready; a hand on the hour ends it
      if (at) {
        if (!stayOpened && at.rest === stayAt && dial.readyLo === dial.lo && dial.readyHi === dial.hi) {
          stayOpened = true;
          stayWant = true;
        }
        if (staying && (!Number.isNaN(want) || keySteps !== 0 || jump !== null)) stayWant = false;
        if (stayWant !== null) {
          setStaying(stayWant);
          if (stayWant) dial = startDrift(dial, rate, end);
          else if (dial.mode === 'drift') dial = release({ ...dial, mode: 'drag' }, how);
          stayWant = null;
        }
      } else {
        stayWant = null;
        setStaying(false);
      }
      // the ready edge grows outward from the own hour, one hour a frame at most on each side
      if (at) {
        if (dial.readyLo > dial.lo && readyFor(dial.readyLo - 1)) dial = setReady(dial, dial.readyLo - 1, dial.readyHi);
        if (dial.readyHi < dial.hi && readyFor(dial.readyHi + 1)) dial = setReady(dial, dial.readyLo, dial.readyHi + 1);
        if (!Number.isNaN(openH)) {
          const opened = openAt(dial, openH);
          if (!opened) return null; // the bar stays away and the caller holds the hour
          dial = opened;
          openH = Number.NaN;
        }
        // input only while the bar is offered
        if (!Number.isNaN(want)) dial = drag(dial, want);
        if (letGo) dial = release(dial, how);
        const keyed = keySteps !== 0 || jump !== null;
        for (; keySteps > 0; keySteps--) dial = keyStep(dial, 1);
        for (; keySteps < 0; keySteps++) dial = keyStep(dial, -1);
        if (jump !== null) dial = { ...dial, mode: 'settle', target: jump };
        // reduced motion: a key's step is there at once (a drag still follows the hand)
        if (keyed && reduced.matches) dial = { ...dial, h: dial.target, v: 0, mode: 'rest' };
      } else if (!isHome(dial) && dial.mode !== 'home') dial = goHome(dial, false); // the flight left: ease home (≤ 1 s)
      want = Number.NaN;
      letGo = false;
      keySteps = 0;
      jump = null;
      // the wheel lets go once it rests
      if (dial.mode === 'drag' && pointerId === null && now - wheelAt > WHEEL_IDLE_MS) {
        dial = release(dial, how);
        wordUntil = now + WORD_MS;
      }
      if (staying && dial.mode === 'drift') {
        dial = stepDrift(dial, dtS, end);
        // the range's end under `veil`: the veil closes, the hour goes back to the start behind it, the veil opens
        if (end === 'veil' && driftEnded(dial)) {
          if (veilAt === 0) {
            veilAt = now;
            veil.classList.add('is-on');
          } else if (now - veilAt >= VEIL_MS) {
            dial = driftFrom(dial, dial.readyLo, rate);
            veilAt = 0;
            veil.classList.remove('is-on');
          }
        }
      } else dial = stepDial(dial, dtS);
      show(!!at);
      if (showing) paint(dial, now);
      if (!at && isHome(dial)) rest = -1; // the next rest starts its own dial
      return isHome(dial) ? null : dial.h;
    },
    wanted() {
      if (!dial || (!showing && Number.isNaN(openH))) return [];
      const d = dial;
      const out: number[] = [];
      for (let k = d.lo; k <= d.hi; k++) out.push(k);
      return out.sort((p, q2) => Math.abs(p - d.own) - Math.abs(q2 - d.own));
    },
    state() {
      if (!dial || isHome(dial)) return 'own';
      return dial.mode === 'rest' || dial.mode === 'drift' ? 'away' : 'moving';
    },
    offers: (at, h) => offersHour(at, h, all),
    opening: () => !Number.isNaN(openH),
  };
}
