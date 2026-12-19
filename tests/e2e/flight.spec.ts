import { expect, test } from '@playwright/test';

// The four scenes (vision D79/D80): the page opens at rest on Golden; Go on carries the camera to the next scene.
// Chromium only: the headless browser draws in software, so the flight moves slowly in wall time; distances, not times,
// are asserted.
test.describe('the four scenes', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'one engine is enough; Chromium matches the phone');

  test('Go on waits for the ground, then carries the camera; the old journey UI is gone', async ({ page }) => {
    test.setTimeout(300_000); // software rendering: the world takes minutes to load and fly here
    await page.goto('/');
    const go = page.locator('.flight-go');
    // no Go on before the scene is ready and the route is built
    await expect(go).toBeHidden();
    await page.waitForFunction(() => document.documentElement.classList.contains('is-scene-ready'), undefined, {
      timeout: 110_000,
    });
    await expect(go).toBeVisible({ timeout: 110_000 });
    await expect(page.locator('.flight-back')).toBeHidden();
    await expect(page.locator('.rail')).toBeHidden();
    await expect(page.locator('.ride')).toBeHidden();
    await go.click();
    // during a move: Pause and Back, no Go on
    await expect(page.locator('.flight-pause')).toBeVisible({ timeout: 60_000 });
    await expect(go).toBeHidden();
    const s = () => page.evaluate(() => (window as unknown as { __flight?: { s: number } }).__flight?.s ?? 0);
    // software frames take seconds each and a step is at most 0.1 s of flight: any distance proves it is carried
    await expect.poll(s, { timeout: 60_000 }).toBeGreaterThan(0.5);
  });
  test('with no GPU path the same controls walk one still per rest, with its line and the end card', async ({
    page,
  }) => {
    await page.goto('/?nogl');
    const shown = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.rest-still')].findIndex((i) => i.classList.contains('is-shown')),
      );
    const name = page.locator('.fc-scene .fc-name');
    await expect(page.locator('.flight-go')).toBeVisible();
    await expect.poll(shown).toBe(0);
    await expect(name).toHaveText('Coast');
    await expect(page.locator('.fc-hint')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect.poll(shown).toBe(1);
    await expect(name).toHaveText('The cove');
    await expect(page.locator('.fc-hint')).toBeHidden();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(shown).toBe(0);
    for (let i = 0; i < 4; i++) await page.locator('.flight-go').click();
    await expect.poll(shown).toBe(4);
    await expect(page.locator('.flight-go')).toHaveText('Fly again');
    await expect(page.locator('.flight-share')).toBeVisible();
    await expect(page.locator('.flight-caption')).toHaveClass(/is-end/, { timeout: 8000 });
    await expect(page.locator('.fc-link:not(.fc-made)')).toHaveAttribute('href', 'https://vaibhavmannq.github.io/');
    await expect(page.locator('.fc-pixel')).toHaveAttribute('href', 'https://vaibhavmannq.github.io/coast-256/');
    await expect(page.locator('.fc-made:not(.fc-pixel)')).toHaveAttribute(
      'href',
      'https://github.com/vaibhavmannq/vaibhavmannq.github.io/blob/world/docs/case-study.md',
    );
    await page.locator('.flight-go').click();
    await expect.poll(shown).toBe(0);
  });
  test('Enter on the end card link follows the link and does not fly again', async ({ page }) => {
    await page.goto('/?nogl');
    const shown = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.rest-still')].findIndex((i) => i.classList.contains('is-shown')),
      );
    await expect(page.locator('.flight-go')).toBeVisible();
    for (let i = 0; i < 4; i++) await page.locator('.flight-go').click();
    await expect.poll(shown).toBe(4);
    await expect(page.locator('.flight-caption')).toHaveClass(/is-end/, { timeout: 8000 });
    // the portfolio itself is not loaded: the request is answered here
    let followed = false;
    await page.route('https://vaibhavmannq.github.io/', (route) => {
      followed = true;
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>portfolio</title>' });
    });
    await page.locator('.fc-link:not(.fc-made)').focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => followed, { timeout: 8000 }).toBe(true);
    await expect(page).toHaveURL('https://vaibhavmannq.github.io/');
  });
  test('the credit names the maker at a rest, links to the portfolio and is reached by Tab', async ({ page }) => {
    await page.goto('/?nogl');
    await expect(page.locator('.flight-go')).toBeVisible();
    const credit = page.locator('.fc-credit');
    await expect(credit).toBeVisible();
    await expect(credit).toHaveText('Coast · by Vaibhav Mann');
    await expect(credit).toHaveAttribute('href', 'https://vaibhavmannq.github.io/');
    let reached = false;
    for (let i = 0; i < 12 && !reached; i++) {
      await page.keyboard.press('Tab');
      reached = await credit.evaluate((el) => el === document.activeElement);
    }
    expect(reached).toBe(true);
  });
  // rests, Back, Pause and holding are checked in tests/unit/flight.test.ts and on the laptop ride (ride-flight.mjs)
});
