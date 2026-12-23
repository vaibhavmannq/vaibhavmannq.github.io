/**
 * The GPU taken away mid-visit (a phone drops it for a page in the background, a driver restarts): three stops drawing for
 * good and nothing brings the world back, so the page goes once to its stills (`?nogl`), at the same rest.
 */
import type { WebGPURenderer } from 'three/webgpu';

/** Pure: the stills' address at `rest`, the rest of the address kept; null where the page already is the stills. */
export function stillsAddress(href: string, rest: number): string | null {
  const url = new URL(href);
  if (url.searchParams.has('nogl')) return null;
  url.searchParams.set('nogl', '');
  url.searchParams.set('rest', String(rest));
  url.searchParams.delete('stay'); // another name for the opening rest
  return url.href;
}

export function watchGpuLoss(renderer: WebGPURenderer, restNow: () => number): void {
  let gone = false;
  // a page being left may lose its GPU on the way out: that is not a loss, and must not turn the visitor back. Coming back
  // to it (the back button) counts again
  let leaving = false;
  let lostWhileLeaving = false;
  window.addEventListener('pagehide', () => {
    leaving = true;
  });
  window.addEventListener('pageshow', () => {
    leaving = false;
    if (lostWhileLeaving) lost();
  });
  const lost = () => {
    lostWhileLeaving = leaving;
    if (gone || leaving) return;
    const to = stillsAddress(location.href, restNow());
    if (to === null) return;
    gone = true;
    location.replace(to);
  };
  // WebGL2's lost context and most of WebGPU's lost devices come through three's hook
  const own = renderer.onDeviceLost.bind(renderer);
  renderer.onDeviceLost = (info) => {
    own(info);
    lost();
  };
  // ...but three r186 keeps quiet about a WebGPU device lost for the reason "destroyed", so the device is asked itself
  const device = (renderer.backend as { device?: { lost?: Promise<unknown> } }).device;
  void device?.lost?.then(lost);
}
