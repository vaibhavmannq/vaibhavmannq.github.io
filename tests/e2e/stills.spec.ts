import { expect, test } from '@playwright/test';

// With no GPU path the same controls walk one still per rest (s48): the first rest's still shows on arrival.
test('with no GPU, the first rest shows its still', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough');
  await page.goto('/?nogl');
  const shown = page.locator('.rest-still.is-shown');
  await expect(shown).toHaveCount(1, { timeout: 10_000 });
  expect(await shown.getAttribute('src')).toMatch(/\/stills\/rest-0\.webp$/);
});

test('the stills: the hint says what works there, and a click on the picture goes on', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'one engine is enough');
  await page.goto('/?nogl');
  const shown = page.locator('.rest-still.is-shown');
  await expect(shown).toHaveAttribute('src', /rest-0\.webp$/, { timeout: 10_000 });
  await expect(page.locator('.fc-hint')).toContainText('go on');
  await expect(page.locator('.fc-hint')).not.toContainText(/drag|hour/);
  await page.mouse.click(300, 200);
  await expect(shown).toHaveAttribute('src', /rest-1\.webp$/);
});

test('the end card’s links take focus only once it shows', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough');
  await page.goto('/?nogl&rest=3');
  await expect(page.locator('.rest-still.is-shown')).toHaveCount(1, { timeout: 10_000 });
  const link = page.getByRole('link', { name: 'See more of my work' });
  await expect(link).toHaveCount(0); // not read out either
  await page.keyboard.press('ArrowRight');
  await expect(link).toBeVisible({ timeout: 10_000 }); // the last rest's own line comes first
  await expect(page.locator('.fc-end')).toHaveCSS('opacity', '1');
  await page.keyboard.press('Tab');
  await link.focus();
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS('outline-style', 'solid');
});

test('with no manifest, the stills show; with no stills either, a way to try again', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough');
  await page.route('**/world/manifest.json*', (route) => route.fulfill({ status: 404 }));
  await page.goto('/?rest=1');
  const shown = page.locator('.rest-still.is-shown');
  await expect(shown).toHaveAttribute('src', /rest-1\.webp$/, { timeout: 10_000 });
  await expect.poll(() => shown.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: 'Reload' })).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(shown).toHaveAttribute('src', /rest-2\.webp$/);

  await page.route('**/world/stills/rest-*', (route) => route.abort());
  await page.goto('/?rest=3');
  await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible({ timeout: 10_000 });
});
