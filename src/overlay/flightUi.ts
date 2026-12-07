/**
 * Coast's controls (vision D79/D80): the viewer is in control. At a rest, **Go on** (at the last rest, **Fly again**
 * and **Share**) and **Back** from the second rest on; during a move, **Pause** (Resume) and **Back**. The veil is the
 * cloud a Back, a Fly again or (reduced motion) a cross-fade passes through. The controls take the hour's light as their
 * tint (`--hour`, set by boot.ts), so they read as part of the world (owner, s47).
 *
 * s48 (vision session 2): each rest's line fades in once the camera is still (scenes.ts); the last rest's line gives
 * way to the end card; rest 0 carries a hint of the controls until the first Go on; `?` opens the keys. With no GPU
 * path the same controls walk five stills, one per rest (`stillsMode`).
 */
import type { Phase } from '../journey/flight';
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
  /** open or close the keys; returns whether they are open */
  toggleHelp(open?: boolean): boolean;
  readonly helpOpen: boolean;
  /** no GPU path: show rest `i`'s still (cross-fades from the one before) */
  still(i: number): void;
}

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
  keys: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="4" width="13" height="8" rx="1.6"/><path d="M4 6.6h.01M6.5 6.6h.01M9 6.6h.01M11.5 6.6h.01M5 9.4h6"/></svg>',
  close: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>',
};

const coarse = () => window.matchMedia('(pointer: coarse)').matches;

/** the address to share: the piece itself, without the tools' parameters */
export const shareUrl = (loc: Pick<Location, 'origin' | 'pathname'>): string => loc.origin + loc.pathname;

export function mountFlightUi(): FlightUi {
  const base = import.meta.env.BASE_URL;
  const root = document.createElement('div');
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
    `<a class="fc-link" href="${END_CARD.href}">${END_CARD.link} <span aria-hidden="true">→</span></a></div>` +
    '</section>' +
    // s49 (owner: "the UI UX part as apple does"): page dots for the five rests over the controls; Back, Share and Keys
    // carry a tooltip with their key (`data-tip`); Keys is a real button (the hint's "? keys" read as one and did nothing)
    `<ol class="flight-dots" aria-hidden="true">${'<li></li>'.repeat(REST_STILLS)}</ol>` +
    '<nav class="flight-bar" aria-label="Journey" hidden>' +
    `<button class="flight-back" type="button" aria-keyshortcuts="ArrowLeft" data-tip="Back  ←">${ICON.back}<span>Back</span></button>` +
    `<button class="flight-go" type="button" aria-keyshortcuts="ArrowRight Enter Space">${ICON.go}<span>Go on</span></button>` +
    `<button class="flight-pause" type="button" aria-keyshortcuts="P Escape" data-tip="P">${ICON.pause}<span>Pause</span></button>` +
    `<button class="flight-share" type="button" data-tip="Share the link" hidden>${ICON.share}<span>Share</span></button>` +
    `<button class="flight-keys" type="button" aria-keyshortcuts="Shift+Slash" aria-expanded="false" data-tip="Keys  ?">${ICON.keys}<span>Keys</span></button>` +
    '</nav>' +
    '<div class="flight-help" role="dialog" aria-label="Keys" hidden>' +
    `<button class="flight-help-close" type="button" aria-label="Close">${ICON.close}</button>` +
    '<h2>Keys</h2><dl>' +
    '<dt><kbd>→</kbd> <kbd>Enter</kbd> <kbd>Space</kbd></dt><dd>Go on to the next scene</dd>' +
    '<dt><kbd>←</kbd></dt><dd>Back to the scene before</dd>' +
    '<dt><kbd>P</kbd> <kbd>Esc</kbd></dt><dd>Pause or resume a move</dd>' +
    '<dt>hold <kbd>Space</kbd></dt><dd>Slow a move down</dd>' +
    '<dt>drag</dt><dd>Look around at a scene</dd>' +
    '<dt><kbd>?</kbd></dt><dd>Show or hide these keys</dd>' +
    '</dl></div>';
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
  const help = $('.flight-help');
  const keys = $<HTMLButtonElement>('.flight-keys');
  const dots = Array.from(root.querySelectorAll<HTMLLIElement>('.flight-dots li'));
  const dotsEl = $('.flight-dots');
  const stillImgs = Array.from(root.querySelectorAll<HTMLImageElement>('.rest-still'));
  if (coarse()) {
    hint.textContent = 'Tap to go on · drag to look around';
    keys.remove();
  } else
    hint.innerHTML =
      '<kbd>→</kbd> go on · <kbd>←</kbd> back · <button type="button" class="fc-keys"><kbd>?</kbd> keys</button>';
  const setHelp = (open: boolean) => {
    help.hidden = !open;
    keys.setAttribute('aria-expanded', String(open));
    return open;
  };
  keys.addEventListener('click', () => setHelp(help.hidden === true));
  hint.querySelector('.fc-keys')?.addEventListener('click', () => setHelp(help.hidden === true));
  $('.flight-help-close').addEventListener('click', () => setHelp(false));
  let isReady = false;
  let isLast = false;
  let last = '';
  let shownRest = -1;
  let restAt = 0;
  let gone = false;
  let shareLabel: number | undefined;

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
    get helpOpen() {
      return !help.hidden;
    },
    toggleHelp(open: boolean = help.hidden === true) {
      return setHelp(open);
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
      back.hidden = !(moving || (phase === 'resting' && rest > 0));
      // the dots: the rests passed, the one here, and (in a move) the one ahead breathing
      dotsEl.hidden = bar.hidden;
      dots.forEach((d, k) => {
        d.classList.toggle('is-past', k < rest);
        d.classList.toggle('is-here', k === rest && !moving);
        d.classList.toggle('is-next', moving && k === rest + 1);
      });
    },
  };
  return ui;
}
