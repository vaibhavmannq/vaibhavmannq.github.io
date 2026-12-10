import { expect, test } from '@playwright/test';
import { collectConsoleErrors } from './helpers';

// One flight (D78, spec §5): the first screen shows only Coast and Fly; the owner's name moves to the end card (F5).
test('the blurred poster leaves once the world has faded in', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough; Chromium matches the phone');
  await page.goto('/?stills=off&webgl&tier=low');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-scene-ready'), undefined, {
    timeout: 180_000,
  });
  // A full-screen blur left under the world made the phone's compositor blur it on every flight frame (s05 trace:
  // 1.58 ms vs 0.56 ms per composited frame on the laptop). It must be gone after the 600 ms fade; the headless browser
  // draws the world in software, so its 700 ms take seconds of wall time.
  await expect(page.locator('#poster')).toBeHidden({ timeout: 10_000 });
});

test('the stills fade on their own compositor layer', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough');
  // with no GPU the rests' stills cross-fade; a plain <img> faded by opacity made Chrome repaint a full-screen picture on
  // every frame of every fade (s05, owner's phone over USB: 52 fps without its own layer, 57.5 with)
  await page.goto('/?nogl');
  await expect(page.locator('.rest-still').first()).toHaveCSS('will-change', 'opacity');
});
