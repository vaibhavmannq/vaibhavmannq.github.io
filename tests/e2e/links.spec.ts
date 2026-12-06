import { expect, test } from '@playwright/test';
import { collectConsoleErrors } from './helpers';

// One flight (D78): the old journey's place links and rail are gone (spec §11: no mid-flight links); removed in F6.
test.skip('a link to a place opens on that place', async ({ page }) => {
  await page.goto('/#midnight');
  await expect(page.locator('#place')).toHaveText('VI · Deep midnight · The ridge', { timeout: 15_000 });
});

test('an unknown place starts at Golden without an error (Review Focus 2)', async ({ page }) => {
  const errors = collectConsoleErrors(page);
  await page.goto('/#foo');
  await expect(page.locator('#place')).toHaveText('I · Golden hour · The beach', { timeout: 15_000 });
  expect(errors).toEqual([]);
});

// One flight (D78): the old journey's place links and rail are gone (spec §11: no mid-flight links); removed in F6.
test.skip('the rail jumps to a place and marks it', async ({ page }) => {
  await page.goto('/');
  await page.locator('#rail a[href="#sunrise"]').click();
  await expect(page.locator('#rail a[href="#sunrise"]')).toHaveAttribute('aria-current', 'location', {
    timeout: 15_000,
  });
  await expect(page.locator('#place')).toHaveText('IX · Sunrise · The rise', { timeout: 15_000 });
});

// One flight (D78): the old journey's place links and rail are gone (spec §11: no mid-flight links); removed in F6.
test.skip('with no GPU, the name and a still show at the start and the end (Review Focus 3)', async ({ page }) => {
  await page.goto('/?nogl&name=on');
  await expect(page.locator('#name')).toBeVisible();
  const visibleStill = page.locator('#stills img[data-shown="true"]');
  await expect(visibleStill).toHaveCount(1, { timeout: 15_000 });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('#place')).toHaveText('IX · Sunrise · The rise', { timeout: 15_000 });
  await expect(visibleStill).toHaveCount(1);
});

// One flight (D78): the old journey's place links and rail are gone (spec §11: no mid-flight links); removed in F6.
test.skip("a link to a place loads that place's sky first, not Golden's (review I2)", async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough for a loading-order check');
  test.setTimeout(180_000);
  // Skies are fetched by the decode worker (s05), so they are watched as requests, not in the page's resource timeline.
  const skies: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/world/sky/')) skies.push(path);
  });
  await page.goto('/?stills=off#midnight');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-scene-ready'), undefined, {
    timeout: 150_000,
  });
  expect(skies).toContain('/world/sky/midnight.jpg');
  expect(skies).not.toContain('/world/sky/golden.jpg');
});
