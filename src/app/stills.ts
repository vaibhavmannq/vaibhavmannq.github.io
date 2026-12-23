/**
 * The stills walk: one picture per rest with the same controls, lines and end card, for a device with no GPU path
 * (boot.ts) and for a visit whose world could not be loaded (`mountStillsPage`).
 */
import { REST_STILLS } from '../journey/scenes';
import { type FlightUi, mountFlightUi } from '../overlay/flightUi';
import { openingRest } from '../overlay/links';
import { createInput, isControl } from './input';

export interface StillsWalk {
  goOn(): void;
  back(): void;
}

/** What the page says when a still will not come either (no connection): the words, and a way to try again. */
function failedNotice(): HTMLElement {
  const notice = document.createElement('div');
  notice.className = 'stills-failed';
  notice.setAttribute('role', 'alert');
  notice.hidden = true;
  notice.innerHTML =
    '<p>Coast could not be loaded. The connection may have dropped.</p><button type="button">Reload</button>';
  notice.querySelector('button')?.addEventListener('click', () => location.reload());
  document.querySelector('.flight-ui')?.append(notice);
  return notice;
}

/** Walks the stills in `ui`, from rest `openAt`. */
export function walkStills(ui: FlightUi, openAt: number): StillsWalk {
  let rest = openAt;
  const lastRest = REST_STILLS - 1;
  const failed = failedNotice();
  const tick = () => {
    ui.still(rest);
    ui.show({ phase: 'resting', rest, veil: 0, last: rest === lastRest });
    const shown = document.querySelector<HTMLImageElement>('.rest-still.is-shown');
    failed.hidden = !(shown?.src && shown.complete && shown.naturalWidth === 0);
    if (shown) shown.style.visibility = failed.hidden ? '' : 'hidden'; // no broken-picture mark
    requestAnimationFrame(tick);
  };
  ui.ready();
  requestAnimationFrame(tick);
  return {
    goOn: () => {
      rest = rest >= lastRest ? 0 : rest + 1;
    },
    back: () => {
      rest = Math.max(0, rest - 1);
    },
  };
}

/**
 * The stills on their own, when the start failed (a file that would not come, an error): needs nothing from boot, and
 * takes the place of whatever it had already put on the page.
 */
export function mountStillsPage(): void {
  const html = document.documentElement;
  for (const old of document.querySelectorAll('.flight-ui')) old.remove();
  delete html.dataset.ld;
  html.dataset.ui = 'capsule';
  html.classList.remove('is-ld-live', 'is-staying', 'is-ui-idle', 'has-hour-bar');
  html.classList.add('is-stills', 'is-flight', 'ui-icons');
  const ui = mountFlightUi();
  const walk = walkStills(ui, openingRest(location.search, location.hash));
  ui.on({ goOn: walk.goOn, back: walk.back, pause: () => undefined, again: walk.goOn });
  createInput({
    isControl,
    active: () => true,
    moving: () => false,
    goOn: walk.goOn,
    back: walk.back,
    pause: () => undefined,
  });
}
