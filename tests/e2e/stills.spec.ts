import { expect, test } from '@playwright/test';

// With no GPU path the same controls walk one still per rest (s48): the first rest's still shows on arrival.
test('with no GPU, the first rest shows its still', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough');
  await page.goto('/?nogl');
  const shown = page.locator('.rest-still.is-shown');
  await expect(shown).toHaveCount(1, { timeout: 10_000 });
  expect(await shown.getAttribute('src')).toMatch(/\/stills\/rest-0\.webp$/);
});
