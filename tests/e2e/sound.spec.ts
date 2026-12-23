import { expect, test } from '@playwright/test';

// plan M8 Task 9; design 2026-11-20-sound-design.md §1: silent and nothing fetched until the visitor asks; a button
// always in view that works from the keyboard; the place in view is fetched first.
test('sound waits for the visitor, then plays the place in view first', { tag: '@gpu' }, async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'one engine is enough');
  const audio: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/world/sound/')) audio.push(new URL(r.url()).pathname.split('/').pop() ?? '');
  });
  test.setTimeout(240_000);
  // s61: Blue hour is rest 2, the arch (`?rest=2`; the hash alone no longer moves the flight, which opened at Golden)
  await page.goto('/?stills=off&webgl&tier=low&rest=2#bluehour');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-scene-ready'), undefined, {
    timeout: 180_000,
  });
  const button = page.locator('#sound');
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(button).toHaveText(/Sound off/);
  await page.waitForTimeout(1000);
  expect(audio).toEqual([]);

  await button.focus();
  await page.keyboard.press('Enter');
  // s61: the toggle shows on once `AudioContext.resume()` resolves; with the world drawn in software that took ~6 s
  // here (the default 5 s wait ran out)
  await expect(button).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  await expect(button).toHaveText(/Sound on/);
  await expect.poll(() => audio.length, { timeout: 10_000 }).toBeGreaterThan(0);
  expect(audio[0]).toBe('cove-lap.m4a'); // s43b: Blue hour's bed is led by the lap
  expect(await page.evaluate(() => sessionStorage.getItem('sound'))).toBe('on');

  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => sessionStorage.getItem('sound'))).toBe('off');
});
