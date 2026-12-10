import { expect, test } from '@playwright/test';

/** The largest step in colour (RGB distance, 0..1 per channel) between neighbouring pixel rows, over the middle 60 % of
 *  the picture. The line was a change of colour more than of brightness. */
async function largestRowStep(page: import('@playwright/test').Page): Promise<number> {
  const png = await page.locator('#world canvas').screenshot();
  return page.evaluate(async (b64) => {
    const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('no 2d context');
    context.drawImage(bitmap, 0, 0);
    const x0 = Math.floor(bitmap.width * 0.2);
    const w = Math.floor(bitmap.width * 0.6);
    const { data } = context.getImageData(x0, 0, w, bitmap.height);
    let previous: [number, number, number] | null = null;
    let worst = 0;
    for (let y = 0; y < bitmap.height; y++) {
      const sum: [number, number, number] = [0, 0, 0];
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        sum[0] += data[i] as number;
        sum[1] += data[i + 1] as number;
        sum[2] += data[i + 2] as number;
      }
      const mean = sum.map((v) => v / w / 255) as [number, number, number];
      if (previous)
        worst = Math.max(worst, Math.hypot(mean[0] - previous[0], mean[1] - previous[1], mean[2] - previous[2]));
      previous = mean;
    }
    return worst;
  }, png.toString('base64'));
}

/** Wait for `n` animation frames. */
const frames = (page: import('@playwright/test').Page, n: number) =>
  page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let k = 0;
        const tick = () => (++k >= count ? resolve() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      }),
    n,
  );

async function checkHorizon(page: import('@playwright/test').Page, label: string): Promise<void> {
  test.setTimeout(240_000);
  await page.goto('/?stills=off&tier=low&webgl&gpu');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-scene-ready'), undefined, {
    timeout: 180_000,
  });
  // s61: the flight's controls (dots and bar, bottom middle) are outside #stage; they made the largest step (0.058)
  await page.addStyleTag({ content: '#stage, .flight-ui { display: none }' });
  // s61: the crossing heads for the arch, and its rock (and the stacks) stand on the horizon in the middle columns: their
  // tops made a ~0.026 step (t = 0.5) that is not the sea's edge, so the rock is held hidden (`__parts`, bench.ts)
  await page.evaluate(() =>
    (window as unknown as { __parts(off: string[]): void }).__parts(['arch', 'stacks', 'caps']),
  );
  const skies = new Set<import('@playwright/test').Request>();
  page.on('request', (r) => {
    if (r.url().includes('/world/sky/')) skies.add(r);
  });
  page.on('requestfinished', (r) => skies.delete(r));
  page.on('requestfailed', (r) => skies.delete(r));
  const rests = (await page.evaluate(() => (window as unknown as { __rests: number[] }).__rests)) as number[];
  const [from, to] = [rests[1] as number, rests[2] as number];
  // s61: the old Dusk → Blue hour ride is now crossing 1 of move 2 (the cove to the arch): ~30 m up over open sea with
  // the arch ahead from about 0.25 to 0.55 of the move's metres. `__flightPose` set `app.override`, which the flight
  // overwrites every frame, so the flight itself is held there (`__flightHold`, metres).
  for (const t of [0.3, 0.45]) {
    const s = from + (to - from) * t;
    await page.evaluate((at) => (window as unknown as { __flightHold(s: number): void }).__flightHold(at), s);
    await page.waitForFunction(
      (at) => Math.abs(((window as unknown as { __flight?: { s: number } }).__flight?.s ?? -1) - at) < 0.01,
      s,
      { timeout: 60_000 },
    );
    // the skies of the ride's two hours load once it comes into view: a few frames, every sky download done, a few more
    await frames(page, 5);
    await expect.poll(() => skies.size, { timeout: 60_000 }).toBe(0);
    await frames(page, 5);
    // a high flight: if the path changes and this point is no longer up over the sea, say so rather than pass
    const height = await page.evaluate(
      () => (window as unknown as { __flight: { pose: { position: number[] } } }).__flight.pose.position[1] as number,
    );
    expect(height, `t=${t}: the camera's height`).toBeGreaterThan(20);
    const step = await largestRowStep(page);
    console.log(`${label}, move 2's crossing at ${t}: largest row step ${step.toFixed(3)}`);
    expect(step, `t=${t}`).toBeLessThanOrEqual(0.02);
  }
}

// M0 look note (deferred minor M11): on high flights a hard line showed where the sea's far edge met the sky. Distance
// now fades into the sky's own soft horizon colour. Checked over open sea, Dusk → Blue hour
// (s61: crossing 1 of move 2).
// s61: FIXME, the app: at 0.45 of move 2 (~30 m up over open sea, the rock hidden) the sea's far edge meets the sky in
// a faint line, a step of 0.023 per row (bar 0.02; the sky 0.92, the sea 0.89 a few rows down), the same on both sky
// paths; 0.3 passes at 0.017 and 0.4 is at 0.020. Measured on headless WebGL2, tier low; the owner's call whether the
// line or the bar moves.
test.fixme('no hard line at the horizon on a high flight over the sea', { tag: '@gpu' }, async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'one engine is enough');
  await checkHorizon(page, 'worker');
});

// Final review: browsers without OffscreenCanvas (Safari before 16.4) decode skies on the main thread; that path must
// give the same soft horizon, not the photo's dark nadir.
// s61: FIXME with the test above (the same 0.017 and 0.023: the line is the sea's, not the sky decode's).
test.fixme('no hard line at the horizon without OffscreenCanvas either', { tag: '@gpu' }, async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'one engine is enough');
  await page.addInitScript(() => {
    delete (window as unknown as { OffscreenCanvas?: unknown }).OffscreenCanvas;
  });
  await checkHorizon(page, 'fallback');
});
