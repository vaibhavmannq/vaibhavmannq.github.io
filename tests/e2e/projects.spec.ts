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
