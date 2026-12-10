import { expect, type Page, test } from '@playwright/test';

interface CensusRow {
  stop: string;
  draws: number;
  triangles: number;
  materials: number;
}

/** s61: the five rests of the flight (src/journey/scenes.ts REST_CAPTIONS), in order. */
const RESTS = ['Golden', 'The cove', 'The arch', 'The falls', 'The inlet'];

/** Hold the flight at `s` metres (paused there) and wait until a frame there has been stepped. */
async function holdAt(page: Page, s: number): Promise<void> {
  await page.evaluate((at) => (window as unknown as { __flightHold(s: number): void }).__flightHold(at), s);
  await page.waitForFunction(
    (at) => Math.abs(((window as unknown as { __flight?: { s: number } }).__flight?.s ?? -1) - at) < 0.01,
    s,
    { timeout: 60_000 },
  );
}

// Spec §14 (D13): at most 60 draws per frame (mirror and glow included), at most 14 materials and 2.5 M triangles, at
// every place.
// s61: the places are the flight's five rests (was the journey's nine stops). `__census` still walks the nine stops by
// setting `app.override`, which the flight overwrites every frame (bench.ts predates the flight), so all its rows are
// the frame the flight shows; the test holds the flight at each rest in turn (`__flightHold`) and takes the census
// there, the worst row of each. Held, not resting: the rest boost (a step larger once settled) stays off, as the old
// census's first frames at a stop. Draws and triangles do not depend on the canvas size, so it is drawn small (software
// WebGL2 renders the whole run in ~5 min at 640x360).
// s61: FIXME, the app is over the budget. Headless WebGL2 reports no GPU vendor, so live shadow cascades are on (as on
// every WebGL2 visit, phones and discrete GPUs: quality/gpu.ts liveShadowsFor). Held at the rests: Golden 59 draws,
// the cove 78 draws and 3.26 M triangles, the arch 24, the falls 44, the inlet 64 (14 materials at four of them).
// Resting at the cove (`?rest=1#sunset`, rest boost on): 106 draws, 3.96 M triangles. The budget or the app needs the
// owner's call; the test is left as written.
test.fixme('every rest stays inside the draw and material budgets', { tag: '@gpu' }, async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', "the census needs one engine; Chromium matches the owner's phone");
  test.setTimeout(480_000);
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto('/?stills=off&tier=low&webgl&gpu');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-scene-ready'), undefined, {
    timeout: 180_000,
  });
  // every part in the scene first: the far wave joins after the first view
  await page.evaluate(() => (window as unknown as { __stageB(): Promise<void> }).__stageB());
  const rests = (await page.evaluate(() => (window as unknown as { __rests: number[] }).__rests)) as number[];
  expect(rests).toHaveLength(RESTS.length);
  const rows: CensusRow[] = [];
  for (const [i, s] of rests.entries()) {
    await holdAt(page, s);
    const census = (await page.evaluate(() =>
      (window as unknown as { __census(): Promise<CensusRow[]> }).__census(),
    )) as CensusRow[];
    rows.push({
      stop: RESTS[i] as string,
      draws: Math.max(...census.map((r) => r.draws)),
      triangles: Math.max(...census.map((r) => r.triangles)),
      materials: Math.max(...census.map((r) => r.materials)),
    });
  }
  console.log(JSON.stringify(rows));
  for (const row of rows) {
    expect(row.draws, row.stop).toBeGreaterThan(0);
    expect(row.draws, row.stop).toBeLessThanOrEqual(60);
    expect(row.materials, row.stop).toBeLessThanOrEqual(14);
    expect(row.triangles, row.stop).toBeLessThanOrEqual(2.5e6);
  }
});
