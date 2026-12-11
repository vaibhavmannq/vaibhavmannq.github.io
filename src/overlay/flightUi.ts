/**
 * Coast's controls (vision D79/D80): the viewer is in control. At a rest, **Go on** (at the last rest, **Fly again**
 * and **Share**) and **Back** from the second rest on; during a move, **Pause** (Resume) and **Back**. The veil is the
 * cloud a Back, a Fly again or (reduced motion) a cross-fade passes through. The controls take the hour's light as their
 * tint (`--hour`, set by boot.ts), so they read as part of the world (owner, s47).
 *
 * s48 (vision session 2): each rest's line fades in once the camera is still (scenes.ts); the last rest's line gives
 * way to the end card; rest 0 carries a hint of the controls until the first Go on (s49, owner: the keys card and `?` removed). With no GPU
 * path the same controls walk five stills, one per rest (`stillsMode`).
 */
import type { Phase } from '../journey/flight';
import { hourGestureFrom } from '../journey/hourGesture';
import { END_CARD, REST_CAPTIONS, REST_STILLS } from '../journey/scenes';

export interface FlightControls {
  goOn(): void;
  back(): void;
  pause(): void;
  again(): void;
}

export interface FlightView {
  phase: Phase;
  rest: number;
  veil: number;
  /** this is the last rest: its button flies again */
  last: boolean;
}

export interface FlightUi {
  /** the route is built: the controls may show */
  ready(): void;
  on(controls: FlightControls): void;
  show(view: FlightView): void;
  /** no GPU path: show rest `i`'s still (cross-fades from the one before) */
  still(i: number): void;
}

/** s49 (owner: "fade away during a move when the mouse is still, as video players do"): ms without a pointer, touch or
 * key in a move before the controls fade (world.css `is-ui-idle`) */
export const IDLE_MS = 2500;

/** ms at rest before the line fades in (the camera has settled), and before the last rest's line gives way */
export const CAPTION_DELAY = 500;
export const END_DELAY = 4200;

/** a small mark per control (stroke icons, 16 px, currentColor) */
const ICON = {
  go: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5"/></svg>',
  back: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8H4M7.5 4.5 4 8l3.5 3.5"/></svg>',
  pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4v8M10 4v8"/></svg>',
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 4v8l6.5-4z"/></svg>',
  again: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.5 8a4.5 4.5 0 1 1-1.3-3.2M12 2.5v2.6H9.4"/></svg>',
  share: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 10V2.5M5 5.2 8 2.3l3 2.9M3.5 8.5v4.5h9V8.5"/></svg>',
};

const coarse = () => window.matchMedia('(pointer: coarse)').matches;

/** the address to share: the piece itself, without the tools' parameters */
export const shareUrl = (loc: Pick<Location, 'origin' | 'pathname'>): string => loc.origin + loc.pathname;

export function mountFlightUi(): FlightUi {
  const base = import.meta.env.BASE_URL;
  // the experience's controls and captions are the page's main content (B8, s55)
  const root = document.createElement('main');
  root.className = 'flight-ui';
  const stills = Array.from(
    { length: REST_STILLS },
    (_, i) => `<img class="rest-still" alt="" decoding="async" data-src="${base}world/stills/rest-${i}.webp">`,
  ).join('');
  root.innerHTML =
    `<div class="rest-stills" aria-hidden="true">${stills}</div>` +
    '<div class="flight-veil" aria-hidden="true"></div>' +
    '<section class="flight-caption" aria-live="polite">' +
    '<div class="fc-scene"><h2 class="fc-name"></h2><p class="fc-line"></p><p class="fc-hint"></p></div>' +
    `<div class="fc-end"><h2 class="fc-name">${END_CARD.name}</h2><p class="fc-line">${END_CARD.line}</p>` +
    `<a class="fc-link" href="${END_CARD.href}">${END_CARD.link} <span aria-hidden="true">→</span></a>` +
    `<a class="fc-link fc-made" href="${END_CARD.madeHref}">${END_CARD.made}</a></div>` +
    '</section>' +
    // s49 (owner: "the UI UX part as apple does"): page dots for the five rests over the controls; Back, Pause and Share
    // carry a tooltip with their key (`data-tip`); in a move the bar is icons only, in full at a rest (owner)
    `<ol class="flight-dots" aria-hidden="true">${'<li></li>'.repeat(REST_STILLS)}</ol>` +
    '<nav class="flight-bar" aria-label="Journey" hidden>' +
    `<button class="flight-back" type="button" aria-keyshortcuts="ArrowLeft" data-tip="Back  ←">${ICON.back}<span>Back</span></button>` +
    `<button class="flight-go" type="button" aria-keyshortcuts="ArrowRight Enter Space">${ICON.go}<span>Go on</span></button>` +
    `<button class="flight-pause" type="button" aria-keyshortcuts="P Escape" data-tip="Pause  P">${ICON.pause}<span>Pause</span></button>` +
    `<button class="flight-share" type="button" data-tip="Share the link" hidden>${ICON.share}<span>Share</span></button>` +
    '</nav>' +
    // s53 (repair plan A3): the maker's name and a way out, opposite the sound toggle; at rests, gone in moves
    `<a class="fc-credit" href="${END_CARD.href}" hidden>Coast · by Vaibhav Mann</a>`;
  document.body.append(root);
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T;
  const veilEl = $('.flight-veil');
  const caption = $('.flight-caption');
  const sceneName = $('.fc-scene .fc-name');
  const sceneLine = $('.fc-scene .fc-line');
  const hint = $('.fc-hint');
  const bar = $('.flight-bar');
  const back = $<HTMLButtonElement>('.flight-back');
  const go = $<HTMLButtonElement>('.flight-go');
  const pause = $<HTMLButtonElement>('.flight-pause');
  const share = $<HTMLButtonElement>('.flight-share');
  const dots = Array.from(root.querySelectorAll<HTMLLIElement>('.flight-dots li'));
  const dotsEl = $('.flight-dots');
  const credit = $<HTMLAnchorElement>('.fc-credit');
  const stillImgs = Array.from(root.querySelectorAll<HTMLImageElement>('.rest-still'));
  // s64: the hour's gesture joins the hint (Stage 3 §4.3; `?hd` for the owner's round)
  const hd = hourGestureFrom(new URLSearchParams(location.search).get('hd'));
  const hourHint = {
    a: coarse()
      ? ['drag to look around', 'slide the bar to turn the hour']
      : ['drag to look around', 'scroll to turn the hour'],
    b: coarse()
      ? ['drag to turn the hour', 'two fingers to look around']
      : ['drag to turn the hour', 'right-drag to look around'],
    c: coarse()
      ? ['drag to look around', 'hold, then drag to turn the hour']
      : ['drag to look around', 'Shift + drag to turn the hour'],
  }[hd].join(' · ');
  if (coarse()) hint.textContent = `Tap to go on · ${hourHint}`;
  else hint.innerHTML = `<kbd>→</kbd> go on · <kbd>←</kbd> back · ${hourHint}`;
  let isReady = false;
  let uiMarked = false;
  // B8 (s55): a screen reader hears when Go on can be pressed; a keyboard visitor finds focus on it (a pointer visitor
  // gets no focus ring: focus moves only after a key has been pressed)
  let keyed = false;
  window.addEventListener('keydown', () => {
    keyed = true;
  });
  const announceReady = () => {
    const status = document.getElementById('ld-status');
    if (status) status.textContent = 'Coast is ready. Press Enter to go on.';
    if (keyed && (document.activeElement === document.body || document.activeElement === null))
      go.focus({ preventScroll: true });
  };
  let isLast = false;
  let last = '';
  let shownRest = -1;
  let restAt = 0;
  let gone = false;
  let shareLabel: number | undefined;
  let activeAt = performance.now();
  let idle = false;
  const html = document.documentElement;
  const setIdle = (on: boolean) => {
    if (on === idle) return;
    idle = on;
    html.classList.toggle('is-ui-idle', on);
  };
  const wake = () => {
    activeAt = performance.now();
    setIdle(false);
  };
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const)
    window.addEventListener(type, wake, { passive: true });

  share.addEventListener('click', () => {
    const url = shareUrl(location);
    const label = share.querySelector('span') as HTMLSpanElement;
    const say = (text: string) => {
      label.textContent = text;
      clearTimeout(shareLabel);
      shareLabel = window.setTimeout(() => (label.textContent = 'Share'), 2200);
    };
    if (typeof navigator.share === 'function') {
      navigator.share({ title: 'Coast', text: REST_CAPTIONS[0]?.line, url }).catch(() => undefined);
      return;
    }
    navigator.clipboard?.writeText(url).then(
      () => say('Link copied'),
      () => say(url),
    ) ?? say(url);
  });

  const ui: FlightUi = {
    ready() {
      isReady = true;
    },
    on(c) {
      go.addEventListener('click', () => (isLast ? c.again() : c.goOn()));
      back.addEventListener('click', () => c.back());
      pause.addEventListener('click', () => c.pause());
    },
    still(i) {
      stillImgs.forEach((img, k) => {
        // decode the one shown and its neighbours, so a Go on never waits on a download
        if (!img.src && Math.abs(k - i) <= 1 && img.dataset.src) img.src = img.dataset.src;
        img.classList.toggle('is-shown', k === i);
      });
    },
    show({ phase, rest, veil, last: lastRest }) {
      veilEl.style.opacity = veil.toFixed(3);
      const now = performance.now();
      setIdle(phase === 'moving' && now - activeAt > IDLE_MS);
      const still = (phase === 'resting' || phase === 'done') && veil === 0;
      if (!still) shownRest = -1;
      else if (shownRest !== rest) {
        shownRest = rest;
        restAt = now;
      }
      if (phase === 'moving') gone = true;
      const since = still ? now - restAt : -1;
      const captionOn = isReady && since >= CAPTION_DELAY;
      const endOn = lastRest && since >= END_DELAY;
      const key = `${isReady}|${phase}|${rest}|${lastRest}|${captionOn}|${endOn}|${gone}`;
      // the load's last mark: Go on can be pressed (the bar shows once the loading screen has gone)
      if (
        !uiMarked &&
        !go.hidden &&
        !bar.hidden &&
        (document.documentElement.classList.contains('is-ld-gone') ||
          document.documentElement.classList.contains('is-ld-open') ||
          !document.documentElement.dataset.ld)
      ) {
        uiMarked = true;
        performance.mark('ui:ready');
        announceReady();
      }
      if (key === last) return;
      last = key;
      isLast = lastRest;
      const scene = REST_CAPTIONS[rest];
      if (scene && captionOn) {
        sceneName.textContent = scene.name;
        sceneLine.textContent = scene.line;
      }
      hint.hidden = rest !== 0 || gone;
      caption.classList.toggle('is-on', captionOn);
      caption.classList.toggle('is-end', endOn);
      const moving = phase === 'moving' || phase === 'paused';
      bar.hidden = !isReady || phase === 'fading';
      go.hidden = phase !== 'resting' && phase !== 'done';
      go.innerHTML = lastRest ? `${ICON.again}<span>Fly again</span>` : `${ICON.go}<span>Go on</span>`;
      go.classList.toggle('is-again', lastRest);
      share.hidden = !(lastRest && !moving);
      pause.hidden = !moving;
      pause.innerHTML = phase === 'paused' ? `${ICON.play}<span>Resume</span>` : `${ICON.pause}<span>Pause</span>`;
      pause.setAttribute('aria-pressed', String(phase === 'paused'));
      pause.dataset.tip = phase === 'paused' ? 'Resume  P' : 'Pause  P';
      back.hidden = !(moving || (phase === 'resting' && rest > 0));
      // the dots: the rests passed, the one here, and (in a move) the one ahead breathing
      dotsEl.hidden = bar.hidden;
      credit.hidden = bar.hidden;
      root.classList.toggle('is-moving', moving);
      dots.forEach((d, k) => {
        d.classList.toggle('is-past', k < rest);
        d.classList.toggle('is-here', k === rest && !moving);
        d.classList.toggle('is-next', moving && k === rest + 1);
      });
    },
  };
  return ui;
}
