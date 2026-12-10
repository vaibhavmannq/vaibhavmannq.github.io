import { expect, test } from '@playwright/test';

// Plan M2.5 Task 6, Review Focus 3: on a phone, a sideways drag turns the head and never scrolls the page. (The
// scroll journey and its upward drag went in C3, s57: the flight moves on Go on.)
test.use({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
// the touches are sent through Chrome's own protocol (the only engine where a scripted touch drives real scrolling)
test.skip(({ browserName }) => browserName !== 'chromium', 'touch input through CDP is Chromium-only');

async function drag(page: import('@playwright/test').Page, dx: number, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const x = 206;
  const y = 600;
  const steps = 12;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= steps; i++)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + (dx * i) / steps, y: y + (dy * i) / steps }],
    });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('a sideways drag turns the head and leaves the page where it is', { tag: '@gpu' }, async ({ page }) => {
  test.setTimeout(240_000);
  // s61: the flight opens at rest on Golden (`?stop=golden` is gone); the head turns only while the flight rests
  await page.goto('/?stills=off&tier=low&webgl');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-scene-ready'), undefined, {
    timeout: 180_000,
  });
  await page.waitForFunction(
    () => (window as unknown as { __flight?: { phase: string } }).__flight?.phase === 'resting',
    undefined,
    { timeout: 60_000 },
  );
  const y0 = await page.evaluate(() => window.scrollY);

  await drag(page, -180, 4);
  // headless frames are slow and stall while new views compile: wait for the eased turn, not a fixed time
  await expect
    .poll(
      async () =>
        Math.abs((await page.evaluate(() => (window as unknown as { __look(): { yaw: number } }).__look())).yaw),
      { timeout: 20_000 },
    )
    .toBeGreaterThan(10);
  expect(await page.evaluate(() => window.scrollY)).toBe(y0);
});
