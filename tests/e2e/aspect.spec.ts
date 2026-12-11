import { expect, type Page, test } from '@playwright/test';
import { collectConsoleErrors } from './helpers';

// s63 (owner: the squash must never come back). three r186's TAAUNode set camera.aspect to 1 on its first frame
// (setViewOffset with a 1x1 target) and nothing restored it until a resize (fixed in 0ba92f1). TAAU runs at the high
// tier, so the test forces it; the camera's shape must match the window after load and after each resize.
// Each frame drawn logs the camera's shape it drew with beside the host's (boot.ts, `__aspectLog`). The log starts
// before a resize, so the first frame after it is in it (a sample between frames missed that one stale frame).
const startLog = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { __aspectLog?: [number, number][] }).__aspectLog = [];
  });
const worstGap = (page: Page) =>
  page.evaluate(async () => {
    const w = window as unknown as { __aspectLog?: [number, number][] };
    const t0 = performance.now();
    while (performance.now() - t0 < 2000 || (w.__aspectLog?.length ?? 0) < 3)
      await new Promise((r) => setTimeout(r, 50));
    const log = w.__aspectLog ?? [];
    delete w.__aspectLog;
    return Math.max(...log.map(([a, b]) => Math.abs(a - b)));
  });

test('the picture keeps the window shape after load and after a resize', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough; Chromium matches the phone');
  // software WebGL2 at the high tier (TAAU) draws a frame in seconds; the load alone takes ~1-2 min
  test.setTimeout(480_000);
  const errors = collectConsoleErrors(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto('/?webgl&tier=high&stills=off');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-scene-ready'), undefined, {
    timeout: 180_000,
  });
  // the load (0ba92f1): the shape TAAU's first frame left stayed until a resize
  await startLog(page);
  expect(await worstGap(page), 'after load').toBeLessThan(0.01);
  for (const [width, height] of [
    [400, 400],
    [640, 360],
  ] as const) {
    await startLog(page);
    await page.setViewportSize({ width, height });
    expect(await worstGap(page), `${width}x${height}`).toBeLessThan(0.01);
  }
  expect(errors).toEqual([]);
});
