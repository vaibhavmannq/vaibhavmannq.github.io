import { expect, test } from '@playwright/test';
import { projects } from '../../src/content/projects';

// Plan M5 Task 5 (spec §10): at Night each project has a lantern and an HTML twin; the twin opens the project's card,
// Esc closes it. The 3D hover and click are checked on a real GPU by .superpowers/m5/lanterns.mjs.
// s61: the flight rests at Night as rest 3, the falls (`?rest=3`; `?stop=night` no longer moves the flight, so the twins
// stayed hidden at Golden); `#night` makes Night the opening place, so its parts load first.
// s61: this test found that the twins could not take focus (world.css hid every `.spots` in the flight, a rule written for
// the `?flight=1` test flight); the rule is gone (71a24de).
test('each project lantern has a keyboard twin that opens its card', { tag: '@gpu' }, async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/?stills=off&tier=low&webgl&rest=3#night');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-scene-ready'), undefined, {
    timeout: 180_000,
  });
  const twins = page.locator('#lantern-twins button');
  await expect(twins).toHaveCount(projects.length);
  // off screen until focused (as the spots' twins), so check it is offered, not that it shows
  await expect(page.locator('#lantern-twins')).not.toHaveAttribute('hidden', { timeout: 30_000 });
  const first = projects[0];
  if (!first) throw new Error('no projects');
  await twins.first().focus();
  // s61: a twin the browser cannot focus sends Enter to the page, where it means Go on
  await expect(twins.first()).toBeFocused();
  await page.keyboard.press('Enter');
  const card = page.locator('dialog.card');
  await expect(card).toBeVisible();
  await expect(card.locator('h2')).toContainText(first.title);
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
});

// One world load for both: the tap that opens a card must not close it again, and the world's keys wait behind it.
test('a tap on a lantern opens its card, and the card keeps the keyboard', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough');
  test.setTimeout(240_000);
  await page.goto('/?tier=low&webgl&rest=3');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-ld-gone'), undefined, {
    timeout: 180_000,
  });
  type W = Window & { __flight?: { phase: string; rest: number }; __projectPx?: () => number[][] };
  const flight = () =>
    page.evaluate(() => {
      const f = (window as W).__flight;
      return `${f?.phase} ${f?.rest}`;
    });
  await expect.poll(() => page.evaluate(() => (window as W).__projectPx?.().length ?? 0)).toBeGreaterThan(0);
  const tapLantern = async () => {
    const [x, y] = await page.evaluate(() => (window as W).__projectPx?.()[0] as [number, number]);
    await page.mouse.click(x, y, { delay: 80 });
  };
  const card = page.locator('dialog.card');
  await tapLantern();
  await expect(card).toBeVisible();
  await page.waitForTimeout(500);
  await expect(card).toBeVisible();
  // with the focus off the card's own buttons, Space and Enter would mean Go on
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  for (const key of ['ArrowRight', 'ArrowLeft', 'Space', 'Enter', 'KeyP']) await page.keyboard.press(key);
  await page.waitForTimeout(500);
  expect(await flight()).toBe('resting 3');
  await expect(card).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  // the backdrop closes it too, and is not a tap on the world
  await tapLantern();
  await expect(card).toBeVisible();
  await page.mouse.click(40, 360, { delay: 80 });
  await expect(card).toBeHidden();
  expect(await flight()).toBe('resting 3');
});
