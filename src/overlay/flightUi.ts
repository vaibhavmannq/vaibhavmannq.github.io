/**
 * Coast's controls (vision D79/D80): the viewer is in control. At a rest, **Go on** (at the last rest, **Fly again**)
 * and **Back** from the second rest on; during a move, **Pause** (Resume) and **Back**. The veil is the cloud a Back or
 * Fly again fades through. The controls take the hour's light as their tint (`--hour`, set by `tint`), so they read as
 * part of the world (owner, s47: "buttons and sound button must be changed and matched with the world").
 */
import type { Phase } from '../journey/flight';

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
}

/** a small mark per control (stroke icons, 16 px, currentColor) */
const ICON = {
  go: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5"/></svg>',
  back: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8H4M7.5 4.5 4 8l3.5 3.5"/></svg>',
  pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4v8M10 4v8"/></svg>',
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 4v8l6.5-4z"/></svg>',
  again: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.5 8a4.5 4.5 0 1 1-1.3-3.2M12 2.5v2.6H9.4"/></svg>',
};

export function mountFlightUi(): FlightUi {
  const root = document.createElement('div');
  root.className = 'flight-ui';
  root.innerHTML =
    '<div class="flight-veil" aria-hidden="true"></div>' +
    '<nav class="flight-bar" aria-label="Journey" hidden>' +
    `<button class="flight-back" type="button" aria-keyshortcuts="ArrowLeft">${ICON.back}<span>Back</span></button>` +
    `<button class="flight-go" type="button" aria-keyshortcuts="ArrowRight Enter Space">${ICON.go}<span>Go on</span></button>` +
    `<button class="flight-pause" type="button" aria-keyshortcuts="P Escape">${ICON.pause}<span>Pause</span></button>` +
    '</nav>';
  document.body.append(root);
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T;
  const veilEl = $('.flight-veil');
  const bar = $('.flight-bar');
  const back = $<HTMLButtonElement>('.flight-back');
  const go = $<HTMLButtonElement>('.flight-go');
  const pause = $<HTMLButtonElement>('.flight-pause');
  let isReady = false;
  let isLast = false;
  let last = '';
  return {
    ready() {
      isReady = true;
    },
    on(c) {
      go.addEventListener('click', () => (isLast ? c.again() : c.goOn()));
      back.addEventListener('click', () => c.back());
      pause.addEventListener('click', () => c.pause());
    },
    show({ phase, rest, veil, last: lastRest }) {
      veilEl.style.opacity = veil.toFixed(3);
      const key = `${isReady}|${phase}|${rest}|${lastRest}`;
      if (key === last) return;
      last = key;
      isLast = lastRest;
      const moving = phase === 'moving' || phase === 'paused';
      bar.hidden = !isReady || phase === 'fading';
      go.hidden = phase !== 'resting' && phase !== 'done';
      go.innerHTML = lastRest ? `${ICON.again}<span>Fly again</span>` : `${ICON.go}<span>Go on</span>`;
      go.classList.toggle('is-again', lastRest);
      pause.hidden = !moving;
      pause.innerHTML = phase === 'paused' ? `${ICON.play}<span>Resume</span>` : `${ICON.pause}<span>Pause</span>`;
      pause.setAttribute('aria-pressed', String(phase === 'paused'));
      back.hidden = !(moving || (phase === 'resting' && rest > 0));
    },
  };
}
