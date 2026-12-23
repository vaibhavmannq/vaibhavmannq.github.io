import { expect, test } from '@playwright/test';

// plan M8 Task 10: a phone can drop the GPU when the browser goes to the background; the stills take over instead of a
// frozen frame. WebGL2's lost context reaches the same hook as WebGPU's lost device (three's onDeviceLost).
test('a lost GPU hands the view to the stills, at the same rest', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough');
  await page.goto('/?webgl&tier=low&rest=1');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-scene-ready'), undefined, {
    timeout: 180_000,
  });
  await expect(page.locator('html')).not.toHaveClass(/is-stills/);
  let loads = 0;
  page.on('framenavigated', () => loads++);
  // the page goes to its stills at once, so this call may lose its page before it answers
  await page
    .evaluate(() => {
      const canvas = document.querySelector('#world canvas') as HTMLCanvasElement;
      canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    })
    .catch(() => undefined);
  await page.waitForURL((url) => url.searchParams.has('nogl'), { timeout: 15_000 });
  expect(new URL(page.url()).searchParams.get('rest')).toBe('1');
  expect(new URL(page.url()).searchParams.get('tier')).toBe('low');
  // a picture is there to look at, and the controls walk on from it
  const shown = page.locator('.rest-still.is-shown');
  await expect(shown).toBeVisible();
  await expect(shown).toHaveCSS('opacity', '1');
  expect(await shown.getAttribute('src')).toMatch(/\/stills\/rest-1\.webp$/);
  await expect.poll(() => shown.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.keyboard.press('ArrowRight');
  await expect(shown).toHaveAttribute('src', /rest-2\.webp$/);
  expect(loads).toBe(1);
});

// The manifest is preloaded with the page (plan M8 Task 10); a preload that does not match the script's fetch would
// download it twice.
test('the manifest is fetched once', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough');
  const hits: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.endsWith('/world/manifest.json')) hits.push(r.url());
  });
  await page.goto('/?webgl&tier=low');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-scene-ready'), undefined, {
    timeout: 180_000,
  });
  expect(hits).toHaveLength(1);
});
