/**
 * The test flight's screen (`?flight=1`, review after s45): one word to start (Fly), the cloud closing in at the end,
 * then "Fly again". Nothing else while flying: html.is-flight hides the rail, the labels, Next and the spots.
 */
import type { Phase } from '../journey/testFlight';

export interface FlightUi {
  ready(): void;
  onGo(go: () => void): void;
  show(phase: Phase, veil: number): void;
}

export function mountFlightUi(): FlightUi {
  const root = document.createElement('div');
  root.className = 'flight-ui';
  root.innerHTML =
    '<div class="flight-veil" aria-hidden="true"></div>' +
    '<button class="flight-go" type="button" hidden>Fly</button>' +
    '<div class="flight-end" hidden><p>End of the test flight</p><button class="flight-again" type="button">Fly again</button></div>' +
    '<p class="flight-hint" hidden>Move to steer · hold to slow</p>';
  document.body.append(root);
  const veilEl = root.querySelector('.flight-veil') as HTMLElement;
  const go = root.querySelector('.flight-go') as HTMLButtonElement;
  const end = root.querySelector('.flight-end') as HTMLElement;
  const again = root.querySelector('.flight-again') as HTMLButtonElement;
  const hint = root.querySelector('.flight-hint') as HTMLElement;
  let last: Phase | null = null;
  let hintTimer = 0;
  return {
    ready() {
      go.hidden = false;
    },
    onGo(fn) {
      const start = () => {
        go.hidden = true;
        end.hidden = true;
        hint.hidden = false;
        window.clearTimeout(hintTimer);
        hintTimer = window.setTimeout(() => (hint.hidden = true), 4000);
        fn();
      };
      go.addEventListener('click', start);
      again.addEventListener('click', start);
    },
    show(phase, veil) {
      veilEl.style.opacity = veil.toFixed(3);
      if (phase !== last) {
        last = phase;
        if (phase === 'done') window.setTimeout(() => (end.hidden = false), 300);
      }
    },
  };
}
