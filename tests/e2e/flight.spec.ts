import { expect, test } from '@playwright/test';

// One flight F1 (spec 2026-12-06-coast-one-flight-design.md): the page is the flight. Chromium only: the headless
// browser draws in software, so the flight moves slowly in wall time; distances, not times, are asserted.
test.describe('the flight', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'one engine is enough; Chromium matches the phone');

  test('Fly waits for the ground, then carries the camera; the old journey UI is gone', async ({ page }) => {
    test.setTimeout(300_000); // software rendering: the world takes minutes to load and fly here
    await page.goto('/');
    const fly = page.locator('.flight-go');
    // Review Focus 5: no Fly before the scene is ready and the route is built
    await expect(fly).toBeHidden();
    await page.waitForFunction(() => document.documentElement.classList.contains('is-scene-ready'), undefined, {
      timeout: 110_000,
    });
    await expect(fly).toBeVisible({ timeout: 110_000 });
    await expect(page.locator('.rail')).toBeHidden();
    await expect(page.locator('.ride')).toBeHidden();
    await fly.click();
    const s = () => page.evaluate(() => (window as unknown as { __flight?: { s: number } }).__flight?.s ?? 0);
    // software frames take seconds each and a step is at most 0.1 s of flight: any distance proves it is carried
    await expect.poll(s, { timeout: 60_000 }).toBeGreaterThan(0.5);
  });
  // holding (Space, a button, a finger) is checked in tests/unit/flight.test.ts and on the laptop ride (F1 Task 5): in
  // software rendering a frame takes seconds, too slow to compare distances here
});
