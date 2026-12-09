import { expect, test } from '@playwright/test';
import { collectConsoleErrors } from './helpers';

// One flight (D78): the old journey's place links and rail are gone (spec §11: no mid-flight links); their tests removed in C7 (s56).
test('an unknown place starts at Golden without an error (Review Focus 2)', async ({ page }) => {
  const errors = collectConsoleErrors(page);
  await page.goto('/#foo');
  await expect(page.locator('#place')).toHaveText('I · Golden hour · The beach', { timeout: 15_000 });
  expect(errors).toEqual([]);
});
