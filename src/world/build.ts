/**
 * The world's base: the ground, the sea and every part placed on them, built in slices and joined while the first
 * view shows (`loadBase`), and the compile-then-join step every part goes through. Moved out of boot.ts (C8).
 */
import { type Texture, TextureLoader } from 'three/webgpu';
import type { App } from '../app/boot';
import { expectBytes, type FetchOptions, fetchBinary, fetchFile, fetchJson, OPTIONAL } from '../assets/loader';
import { worldUrl } from '../assets/worldUrl';
import { SHOTS } from '../journey/shots';
import { STOPS } from '../journey/stops';
import { STOP_IDS, type StopId } from '../journey/types';
import { gpuHints } from '../quality/gpu';
import { TIERS } from '../quality/tiers';
import { runAll, runSliced } from '../shared/slice';
import { createArch, createRockMaterial, decodeArch, type RimKey } from './arch';
import { type AuroraData, createAurora } from './aurora';
import { askForLight, loadBakedMaps } from './baked';
import { BOWL, createBowl, fallsLayout, rimTrees } from './bowl';
import { capInstances, windClipped } from './caps';
import { createCliffs, decodeCliffs } from './cliffs';
import { createCloudSea, DECK_OUTER } from './cloudSea';
import { coronaCurves, coronaShot } from './corona';
import { COVE_SEEN_FROM } from './cove';
import { cragPrisms, createCrags, edgeScrub } from './crags';
import { createDressing, decodeDressing } from './dressing';
import {
  bakeCapsSteps,
  bakeGroveSteps,
  bakePropsSteps,
  createCaps,
  createGrove,
  createGroveProps,
  createLoneTree,
  decodeGrove,
  type PropsLook,
  SUNSET_CROWN,
  SUNSET_FRAME,
  SUNSET_SCRUB,
  scrubInstances,
} from './grove';
import {
  createDrawnHeightSampler,
  createHeightSampler,
  createSurfaceSampler,
  type GridMeta,
  type HeightAt,
  type Patch,
  patchCut,
  withPatch,
} from './heights';
import {
  APPROACH_OWNER,
  approachBoulders,
  approachPlants,
  approachShown,
  approachWoods,
  INLET_OWNER,
  inletGrass,
  inletShown,
  inletToe,
} from './inlet';
import { createLife } from './life';
import { LIVE_CASTERS, LIVE_RECEIVERS, type LightUniforms } from './light';
import { createMeadow, PLANT_STOPS } from './meadow';
import { createNightLife, NIGHT_REEDS_ON } from './nightlife';
import type { WorldPart } from './part';
import { neededSoon, type OpensAt, PART_STOPS, partOrder } from './partOrder';
import { createPeaks } from './peaks';
import { createPebbles, createStones } from './pebbles';
import { createPlankton, waterline } from './plankton';
import { PLATEAU_OWNER, plateauBoulders, plateauPlants, plateauWoods, streamCourse } from './plateau';
import { createRidge, ridgeHeight, scatterRidge } from './ridge';
import { PLANT_STRIDE, scatterCoveSteps } from './scatter';
import { createSea, heightTexture, SEA_MODE } from './sea';
import type { Sky } from './sky';
import { createStacks, decodeStacks, stacksMetaFor } from './stacks';
import { createStream, streamShown } from './stream';
import { loadSurfaces, scansFor } from './surface';
import { baseGeometrySteps, createTerrain } from './terrain';
import { scatterTussocks } from './tussocks';
import { shellGeometrySteps, shellLedgePlants, shellTop } from './wallShell';
import { createWaterfall } from './waterfall';

/**
 * Lets the browser run a due frame (the lantern room) without waiting for one: a frame wait serialised the GPU's shader
 * builds and doubled the load (R216: terrain joined at 12.8 s, not 5.9).
 */
const yieldChannel = new MessageChannel();
const yieldWaiting: (() => void)[] = [];
yieldChannel.port1.onmessage = () => yieldWaiting.shift()?.();
/**
 * A plain task, not `scheduler.yield()` (s29 Task 7b): a scheduler.yield continuation runs ahead of a due frame, so the
 * room did not draw between slices (frozen 0.7-0.9 s through the sliced scatter); a posted message does not, and has
 * no setTimeout clamp.
 */
/** Resolves once `el` carries class `name` (at once if it already does). */
const whenClass = (el: Element, name: string): Promise<void> =>
  new Promise((resolve) => {
    if (el.classList.contains(name)) return resolve();
    const watch = new MutationObserver(() => {
      if (!el.classList.contains(name)) return;
      watch.disconnect();
      resolve();
    });
    watch.observe(el, { attributes: true, attributeFilter: ['class'] });
  });
export const yieldTask = () =>
  new Promise<void>((resolve) => {
    yieldWaiting.push(resolve);
    yieldChannel.port2.postMessage(0);
  });
/** A build sliced for the lantern room (shared/slice.ts) runs this long before the browser may draw (s29 Task 7b). */
const SLICE_MS = 8;
/** ...and this long once the world shows (the far wave's bakes) */
const FAR_SLICE_MS = 4;
/** s51: the longest a far part waits for the flight to rest before it compiles anyway (ms). */
const HOLD_FAR_MS = 20000;
/** ms between two far parts' compiles (B6, s54) */
const FAR_BREATH_MS = 300;
/**
 * A part joins the scene once its shader is compiled (no hitch when it first shows). compileAsync skips hidden
 * objects, so a part that starts hidden is shown for the compile only; its first update decides. A part that fails
 * is left out with a warning; the rest of the world goes on (final review I1).
 */
/**
 * Item 1b: who casts and takes the live key shadow. Set before the part's compile (S1, s45): taking a shadow changes
 * the shader, so flags set only when it joined made three rebuild the rock's and the ground's 100-120 kB shaders
 * mid-frame (4-5 s freezes on the laptop).
 */
export function shadowRoles(part: WorldPart, name: string, live: boolean): void {
  if (!live) return;
  const cast = LIVE_CASTERS.test(name);
  const take = LIVE_RECEIVERS.test(name);
  if (cast || take)
    part.object.traverse((o) => {
      o.castShadow = cast;
      o.receiveShadow = take;
    });
}

async function compileFor(app: App, part: WorldPart, name: string): Promise<void> {
  shadowRoles(part, name, app.pipeline?.liveShadows === true);
  const shown = part.object.visible;
  part.object.visible = true;
  const t0 = performance.now();
  try {
    // the sea is never drawn in its own mirror
    await app.pipeline?.compile(part.object, { mirror: name !== 'sea' });
  } finally {
    part.object.visible = shown;
    // S1 (s45): each part's compile on the page's timeline (devtools, or performance.getEntriesByType('measure'))
    performance.measure(`compile:${name}`, { start: t0, end: performance.now() });
  }
}

export async function compileThenAdd(app: App, part: WorldPart, name: string): Promise<void> {
  try {
    await compileFor(app, part, name);
    app.addPart(part, name);
  } catch (error) {
    console.warn(`${name} failed to join`, error);
    giveUp(app, [name]);
  }
}

/** Marks those of `names` that have not joined as never coming, so nothing waits for them. */
function giveUp(app: App, names: readonly string[]): void {
  for (const n of names) {
    if (app.joined.has(n)) continue;
    app.failed.add(n);
    app.baseNames.delete(n);
    app.placeNames.delete(n);
  }
}

/** The parts made from each pack of files, for `giveUp` when a file does not come. */
const COVE_PACK = [
  'pebbles',
  'cliffs',
  'grove',
  'plateau-woods',
  'approach-woods',
  'lonetree',
  'scrub',
  'edge-dusk',
  'edge-sunrise',
  'rimtrees',
  'caps',
];
const HEADLAND_PACK = ['arch', 'stacks', 'plankton'];

/** A picture as a texture, its file fetched as every other file is (tried again, never waited for in silence). */
async function loadTexture(path: string, options?: FetchOptions): Promise<Texture> {
  const url = URL.createObjectURL(await fetchFile(worldUrl(path), options));
  try {
    return await new TextureLoader().loadAsync(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The land's heights; rejects, as when they do not come, if they are not the grid the manifest names. */
async function fetchHeights(grid: GridMeta): Promise<ArrayBuffer> {
  const buf = await fetchBinary('base/heights.bin');
  expectBytes('base/heights.bin', buf.byteLength, grid.nx * grid.ny * 2);
  return buf;
}

export interface EarlySea {
  heightsBuf: ArrayBuffer;
  heightMap: ReturnType<typeof heightTexture>;
  sea: ReturnType<typeof createSea>;
}

/** B3 (s55): fetch the heights and start the sea's compile beside stage A's: its shader is the load's long pole (5-9 s
 * cold). Three loads each, back to back: the world whole 1.6-2.9 s sooner. Rejects when the heights will not come (there is no
 * land without them); null when only the sea failed, which stage B then tries again. */
export async function earlySea(app: App, light: LightUniforms): Promise<EarlySea | null> {
  const meta = app.manifest.base;
  const heightsBuf = await fetchHeights(meta.heights);
  try {
    const heightMap = heightTexture(new Uint16Array(heightsBuf), meta.heights);
    const sea = createSea(heightMap, meta.heights, light, TIERS[app.tier], SEA_MODE);
    // compiled now, joined by stage B as before (its compile there then finds the programs built)
    void compileFor(app, sea, 'sea-early').catch(() => undefined);
    return { heightsBuf, heightMap, sea };
  } catch {
    return null;
  }
}

export async function loadBase(
  app: App,
  sky: Sky,
  light: LightUniforms,
  auroraActive: boolean,
  /** the stop the visitor is at when stage B starts: its parts compile first (plan M2.5 Task 8) */
  opening: () => StopId,
  reducedMotion: boolean,
  /** resolves once the loading screen has gone (B2): the far wave waits for it, so it never slows the first view */
  farGate: Promise<void> = Promise.resolve(),
  /** compiled first after the gate: the small parts stage A used to wait for (Dusk's and Night's lanterns, the shallows) */
  beforeFar: () => Promise<unknown> = () => Promise.resolve(),
  /** the heights and the sea, made and compiling since stage A (B3) */
  early: Promise<EarlySea | null> = Promise.resolve(null),
  /**
   * s66: more stops whose parts the first view waits for (a link's rest of two places, its hour): the near wave's too; and
   * the stops of the rests on either side, whose parts are made with them
   */
  opens: OpensAt = { here: [], before: [], after: [] },
  /** `?walk`: nothing but the opening place will ever be seen, so what only other places show is neither fetched nor compiled */
  onlyHere = false,
  /** the baked light's list, asked for since stage A (baked.ts askForLight) */
  lightAsked = askForLight(onlyHere ? 'sunset' : opening(), STOP_IDS),
): Promise<void> {
  const dressingMeta = app.manifest.base.dressing;
  const auroraMeta = app.manifest.base.aurora;
  const archMeta = app.manifest.base.arch;
  const stacksMeta = stacksMetaFor(app.manifest.base);
  const cliffsMeta = app.manifest.base.cliffs;
  const groveMeta = app.manifest.base.grove;
  // Opening on a cove stop, the cove pack (its cliffs and grove, 0.75 MB) is fetched with the base, not after it: on
  // 10 Mbit/s they joined 1.7 s after the ground and popped into Golden's first view (plan M8 Task 5).
  const coveFiles = () => {
    const cliffs = Promise.resolve(cliffsMeta && !onlyHere ? fetchBinary(cliffsMeta.file) : null);
    const grove = Promise.resolve(groveMeta ? fetchBinary(groveMeta.file) : null);
    for (const file of [cliffs, grove]) file.catch(() => undefined); // its failure is handled where it is awaited
    return { cliffs, grove };
  };
  const hereStops = [opening(), ...opens.here];
  const coveHere = hereStops.some((s) => COVE_SEEN_FROM.has(s));
  const coveEarly = coveHere ? coveFiles() : null;
  // The baked light (Task 11): shadows and the sky's share; `?baked=off` leaves every place unshadowed (an A/B). A
  // failed download leaves it off too: the light is as before, never broken.
  // finer ground near places (Task 10; a 4 m patch over the cove): small (43 kB), with the base, since every plant and rock is placed from the
  // heights as it loads. `?patch=off` and a failed fetch leave the 8 m ground whole.
  const patchMetas = app.manifest.base.patches ?? [];
  const patchesLoaded: Promise<Patch[]> = Promise.all(
    patchMetas.map(async (p) => {
      const buf = await fetchBinary(p.file, OPTIONAL);
      expectBytes(p.file, buf.byteLength, p.nx * p.ny * 2);
      return { q: new Uint16Array(buf), meta: p };
    }),
  ).catch(() => []);
  const bakedMaps = (async () => {
    // the opening hour's pair before the first view, the other hours after it (Task 11e: −2.6 MB on a first visit)
    const m = await loadBakedMaps(lightAsked, yieldTask, onlyHere ? 'sunset' : opening(), STOP_IDS);
    const first = m.order[0];
    const layer = first ? await m.loadHour(first) : -1;
    // the first upload must carry every layer (the empty ones are lit everywhere), not only the one just filled
    m.coarse.clearLayerUpdates();
    m.fine.clearLayerUpdates();
    return { ...m, layer };
  })().catch(() => null);
  const seaFirst = await early;
  // a scenery file that does not come costs its own part, never the land
  const without = (name: string) => (error: unknown) => {
    console.warn(`${name} failed to load`, error);
    giveUp(app, [name]);
    return null;
  };
  // the first three are the land itself: without one of them this rejects, and boot shows the stills
  const [heightsBuf, ringBuf, colour, dressingBuf, auroraData, groundTex] = await Promise.all([
    seaFirst ? seaFirst.heightsBuf : fetchHeights(app.manifest.base.heights),
    fetchBinary('base/ring.bin'),
    loadTexture('base/colour.webp'),
    dressingMeta ? fetchBinary(dressingMeta.file, OPTIONAL).catch(without('dressing')) : null,
    auroraMeta && !onlyHere ? fetchJson<AuroraData>(auroraMeta.file, OPTIONAL).catch(without('aurora')) : null,
    // the ground's close-up detail (Task 9): a failed download leaves the colour map alone, as before
    onlyHere
      ? undefined
      : Promise.all([loadTexture('base/ground.jpg', OPTIONAL), loadTexture('base/ground-macro.jpg', OPTIONAL)]).then(
          ([detail, macro]) => ({ detail, macro }),
          () => undefined,
        ),
  ]);
  const meta = app.manifest.base;
  expectBytes('base/ring.bin', ringBuf.byteLength, meta.ring.nr * meta.ring.na * 2);
  const heights = new Uint16Array(heightsBuf);
  const patches = await patchesLoaded;
  performance.mark('b:fetched');
  // every placement reads the ground with the patches laid over it, sampled as the base is
  const heightAt = withPatch(createHeightSampler(heights, meta.heights), patches, createHeightSampler);
  const surfaceWith = () => withPatch(createSurfaceSampler(heights, meta.heights), patches, createSurfaceSampler);
  // Night's lagoon is fed by the falls, not the sea: no tide bands there (rock.ts). Its middle lies between the pool
  // and the camera; 120 m reaches the bowl's walls.
  // s18: the bowl's own middle (plan M5 Task 1); its walls stand 34-48 m out, the crater's 8 m slopes up to 70 m.
  const lagoon = { x: BOWL.x, y: BOWL.y, r: 62 };
  // the base grid in slices (s29 Task 7b: its normals alone froze the lantern room ~0.15 s)
  const holes = patches.map((p) => patchCut(p.meta)).filter((c) => c !== null);
  const baseGeo = await runSliced(baseGeometrySteps(heights, meta.heights, undefined, holes), SLICE_MS, yieldTask);
  performance.mark('b:ground');
  const patchParts = [];
  for (const p of patches)
    patchParts.push(await runSliced(baseGeometrySteps(p.q, p.meta, meta.heights), SLICE_MS, yieldTask));
  // s44, audit item 2: the scanned surfaces arrive before the materials that read them are built; S2 (s45): only on
  // discrete graphics (without them loaded every material builds as before the scans)
  if (scansFor(gpuHints(app.pipeline))) await loadSurfaces().catch((e) => console.warn('surfaces', e));
  performance.mark('boot:surfaces');
  const heightMap = seaFirst ? seaFirst.heightMap : heightTexture(heights, meta.heights);
  const sea = seaFirst ? seaFirst.sea : createSea(heightMap, meta.heights, light, TIERS[app.tier], SEA_MODE);
  app.pipeline?.setMirror(sea.mirror);
  const terrain = createTerrain(
    heights,
    new Uint16Array(ringBuf),
    colour,
    meta,
    sky,
    lagoon,
    light,
    baseGeo,
    groundTex,
    patchParts,
  );
  // One material for every rock part (D13); the lagoon's fresh water wears no barnacle line (plan M5 Task 1).
  const rock = createRockMaterial(
    lagoon,
    light.aurora as unknown as Parameters<typeof createRockMaterial>[1],
    undefined, // no baked sky share on rock either (R225)
    light as unknown as RimKey,
  );
  const parts: [string, WorldPart][] = [
    ['terrain', terrain],
    ['sea', sea],
  ];
  // Night's fireflies and glowing reeds (plan M5 Task 4)
  parts.push(['nightlife', createNightLife(reducedMotion)]);
  // Night's bowl of basalt columns (plan M5 Task 1): made here, no download. s37: its layered stone walls in slices
  const nightFalls = SHOTS.night.falls;
  const shell = nightFalls
    ? await runSliced(
        shellGeometrySteps({ x: nightFalls.x, y: nightFalls.yLip }, { x: SHOTS.night.cam[0], y: SHOTS.night.cam[1] }),
        SLICE_MS,
        yieldTask,
      )
    : null;
  if (SHOTS.night.falls)
    parts.push([
      'bowl',
      createBowl(
        rock,
        { x: SHOTS.night.falls.x, y: SHOTS.night.falls.yLip },
        { x: SHOTS.night.cam[0], y: SHOTS.night.cam[1] },
        NIGHT_REEDS_ON, // Task 20f: the drums near the eye rounded
        // s37: layered stone walls in place of the prisms
        shell,
      ),
    ]);
  // The cove's grass and flowers (plan M3 Task 1): made here from the base heights, no download.
  // Deep midnight's ridge top (plan M6 Task 2): a designed ground around the eye, in the terrain's material, and its
  // heather and grass as the meadow's sixth stop
  await yieldTask(); // the lantern room may draw between build steps (R216)
  const surface = surfaceWith();
  const mid = SHOTS.midnight;
  const ridgeSite = { x: mid.cam[0], y: mid.cam[1], ground: surface(mid.cam[0], mid.cam[1]), yaw: mid.look[0] };
  // the ridge stands on the base ground as drawn (flat triangles), never under it (plan M8 Task 7: on the steep west drop
  // the drawn base stood over the smooth height and showed through as a pale bare slab)
  const drawn = withPatch(createDrawnHeightSampler(heights, meta.heights), patches, createDrawnHeightSampler);
  const underRidge = (x: number, y: number) => Math.max(surface(x, y), drawn(x, y));
  const ridgeGround = ridgeHeight(underRidge, ridgeSite);
  // the flight clears the ground as every placement reads it, the drawn triangles and the ridge's mesh
  // (tools/journey/obstacles.ts loadWorldHeights checks the route against the same)
  app.heightAt = (x, y) => Math.max(heightAt(x, y), drawn(x, y), ridgeGround(x, y));
  parts.push(['ridge', createRidge(underRidge, ridgeSite, meta.heights, terrain.material)]);
  // its ranges fading with distance (plan M6 Task 4)
  // the far plain under the ranges starts where the deck's box ends (the deck reaches north to -100, below)
  const deckBox = mid.cloudsea ? DECK_OUTER : undefined;
  parts.push(['peaks', createPeaks({ x: ridgeSite.x, y: ridgeSite.y, z: mid.eyeZ }, ridgeSite.yaw, light, deckBox)]);
  // s63 T7 (owner: "fake stones at top left"; the stones only the ride's end showed: "add in all or remove", remove):
  // First light's far stacks and reef (s39) are gone
  performance.mark('b:ridge');
  await yieldTask(); // the lantern room may draw between build steps (R216)
  // in slices: one block, it froze the lantern room ~0.3 s (s29 Task 7b)
  const cove = await runSliced(scatterCoveSteps(surface), SLICE_MS, yieldTask);
  performance.mark('b:cove');
  const ridgePlants = scatterRidge(ridgeGround, ridgeSite, PLANT_STOPS.indexOf('midnight'));
  // Sunset's tussocks along the sea's edge and over its hill (plan Task 16e, s33)
  // and Dusk's over the plateau to the right of its gaze (s36, Task 18d)
  const sunsetTussocks = scatterTussocks(surface);
  const duskTussocks = scatterTussocks(surface, 'dusk');
  const tussocks = new Float32Array(sunsetTussocks.length + duskTussocks.length);
  tussocks.set(sunsetTussocks);
  tussocks.set(duskTussocks, sunsetTussocks.length);
  // s63 T6: move 3's plateau: a burn to the sea, and a meadow of heather, rank grass and pale flowers along the crossing
  const course = streamCourse(drawn);
  const plateau = plateauPlants(drawn, course, PLATEAU_OWNER);
  // s63 T7: the inlet's clifftops in dense rank grass (its own, shown whenever the cove is in play)
  const inlet = inletGrass(drawn, INLET_OWNER);
  // s67: heath on the land move 4 looks over on its way in
  const approach = approachPlants(drawn, APPROACH_OWNER);
  const plants = new Float32Array(
    cove.data.length + ridgePlants.length + tussocks.length + plateau.length + inlet.length + approach.length,
  );
  let at = 0;
  for (const part of [cove.data, ridgePlants, tussocks, plateau, inlet, approach]) {
    plants.set(part, at);
    at += part.length;
  }
  await yieldTask(); // the lantern room may draw between build steps (R216)
  parts.push(['meadow', createMeadow({ data: plants, count: plants.length / PLANT_STRIDE }, light, app.camera)]);
  performance.mark('b:meadow');
  await yieldTask(); // the lantern room may draw between build steps (R216)
  // Crags on the bare faces a look-around reveals (M8.5 #2): basalt columns on the ground as drawn (D32), made here.
  // owner (s62): no crags for First light (seen on the way into the inlet, gone on arriving: "remove those stones")
  const cragSites = STOPS.filter((s) => COVE_SEEN_FROM.has(s.id) && s.id !== 'firstlight').map((s) => ({
    id: s.id,
    x: s.cam[0],
    y: s.cam[1],
    yaw: s.landscape.yaw,
  }));
  for (const [i, site] of cragSites.entries()) {
    const prisms = cragPrisms(drawn, [site], 7 + i);
    if (prisms.length) parts.push([`crags-${site.id}`, createCrags(rock, prisms, site.id, STOP_IDS)]);
  }
  // s63 T6 (owner: "remove the boxy clumps"): s50's basalt prisms on move 3's plateau are gone; rounded boulders in
  // drifts and the burn instead, shown on that flight only
  parts.push(['boulders', createStones(plateauBoulders(drawn, course), rock, streamShown)]);
  parts.push(['stream', createStream(course, drawn, light, reducedMotion)]);
  // s63 T7 (owner: "a rocky shore"): rounded rocks along the inlet's cliff toe, shown with the cove
  parts.push(['inlet-rocks', createStones(inletToe(drawn), rock, inletShown)]);
  // s67 (owner: "barren ... just green sheet"): boulders and (with the grove, below) woods on the land move 4 looks over
  parts.push(['approach-rocks', createStones(approachBoulders(drawn), rock, approachShown)]);
  await yieldTask(); // the lantern room may draw between build steps (R216)
  // The life layer (plan M3 Task 6): gulls, bats, the flock, petals and dew in one sprite draw; First light's fish ring.
  parts.push(['life', createLife(light, surfaceWith(), reducedMotion)]);
  if (dressingMeta && dressingBuf) {
    try {
      expectBytes(dressingMeta.file, dressingBuf.byteLength, (dressingMeta.trees + dressingMeta.scrub) * 8);
      const instances = decodeDressing(new Uint16Array(dressingBuf), dressingMeta, meta.heights);
      parts.push(['dressing', createDressing(instances, heightAt)]);
    } catch (error) {
      without('dressing')(error);
    }
  }
  await yieldTask(); // the lantern room may draw between build steps (R216)
  // The four unknowns (M2). Each hides itself wherever its hour or place is not in play.
  const { night, midnight } = SHOTS;
  if (auroraData && night.aurora && midnight.aurora) {
    // Night's curtains are the corona made here (plan M5 Task 3); Midnight keeps the baked ones
    const aurora = createAurora(
      { ...auroraData, night: coronaCurves() },
      coronaShot(night.aurora),
      midnight.aurora,
      auroraActive,
    );
    // s37, the owner's call (finish plan §3 Night 6; D48): the aurora stays in the water's mirror
    parts.push(['aurora', aurora]);
  }
  // plan M6 Task 4: the deck reaches north to y = -100 (coast.py's box stops at -420), so the nearest range stands in it
  // across the whole view; it only forms under a camera above it, so Night's lagoon never sees it from inside
  if (midnight.cloudsea) {
    const [bx0, bx1, by0] = midnight.cloudsea.box;
    const deck = { ...midnight.cloudsea, box: [bx0, bx1, by0, -100] as typeof midnight.cloudsea.box };
    parts.push([
      'cloud',
      createCloudSea(deck, heightMap, meta.heights, light, { x: mid.cam[0], y: mid.cam[1], z: mid.eyeZ }, DECK_OUTER),
    ]);
  }
  await yieldTask(); // the lantern room may draw between build steps (R216)
  // the falls in two tiers come from the bowl's alcove (plan M5 Task 2)
  if (night.falls) parts.push(['falls', createWaterfall(fallsLayout(), light)]);
  performance.mark('b:falls');
  const maps = await bakedMaps;
  if (maps) {
    light.baked.setMaps(maps.meta, maps.coarse, maps.fine);
    app.pipeline?.renderer.initTexture(maps.coarse);
    await yieldTask();
    app.pipeline?.renderer.initTexture(maps.fine);
    if (maps.layer >= 0) light.baked.markPresent(maps.layer);
    // the other hours once the first view is up, in journey order; each layer goes up alone (a texture write, no new
    // shader: R38) and is read from the frame it lands. A failed one stays unshadowed, as `?baked=off`.
    void (async () => {
      if (onlyHere) return;
      await whenClass(document.documentElement, 'is-scene-ready');
      for (const hour of maps.order.slice(1)) {
        try {
          light.baked.markPresent(await maps.loadHour(hour));
          performance.mark(`baked:${hour}`);
        } catch {
          // that hour keeps no baked shadow
        }
      }
    })();
  }
  const byName = new Map(parts);
  // All compiles start at once, nearest parts first (the driver builds pipelines in parallel); each part joins as
  // soon as its own shader is ready, never waiting for one that is slower but not needed here (plan M2.5 Task 8).
  const join = async (name: string) => {
    const part = byName.get(name);
    if (part) return compileThenAdd(app, part, name);
    // a pack's part kept for the far wave: made now, once its pack's files are in
    await (HEADLAND_PACK.includes(name) ? rockReady : coveReady);
    const make = later.get(name);
    try {
      if (make) await compileThenAdd(app, await make(), name);
    } catch (error) {
      without(name)(error);
    }
    later.delete(name);
    giveUp(app, [name]); // (nothing to do for one that has joined)
  };
  // The headland pack (the arch and the stacks, 1.9 MB of rock) and the cove pack (its cliffs and grove, 0.7 MB) are
  // fetched after the base, so the ground and sea never wait for them, and a failed download costs only that pack
  // (final review I1).
  let capsFound: (caps: Float32Array) => void = () => undefined;
  const capsAt = new Promise<Float32Array>((resolve) => {
    capsFound = resolve;
  });
  const surfaceAt = surfaceWith();
  // The packs' parts that neither the opening place, the first Go on nor the rest before needs are only noted here, and
  // made after the loading screen has gone, in the far wave: baking the plateau's woods alone takes 0.8 s of the page's
  // time on a desktop, more on a phone
  const soon = neededSoon([...COVE_PACK, ...HEADLAND_PACK], { ...opens, here: hereStops });
  const later = new Map<string, () => WorldPart | Promise<WorldPart>>();
  /** Makes a pack's part and starts its compile, or notes it for the far wave. One that cannot be made costs only itself. */
  const place = async (joins: Promise<void>[], name: string, make: () => WorldPart | Promise<WorldPart>) => {
    if (!soon.has(name)) {
      later.set(name, make);
      return;
    }
    try {
      joins.push(compileThenAdd(app, await make(), name));
    } catch (error) {
      without(name)(error);
    }
  };
  /**
   * A bake of plants: behind the loading screen in one go (in slices, a frame of the hidden world after each made it take
   * several times as long); once the world shows, in slices, so its frames stay on time (and the governor looks away).
   */
  const baked = async (steps: ReturnType<typeof bakeGroveSteps>) => {
    if (!document.documentElement.classList.contains('is-scene-ready')) return runAll(steps);
    app.baking = true;
    try {
      return await runSliced(steps, FAR_SLICE_MS, yieldTask);
    } finally {
      app.baking = false;
    }
  };
  let nearBegun: () => void = () => undefined;
  /** the near wave's compiles have begun: a pack whose files came early still compiles after them, as it always has */
  const afterNear = new Promise<void>((resolve) => {
    nearBegun = resolve;
  });
  const coveReady = (async () => {
    const joins: Promise<void>[] = [];
    let rocksIn: Promise<void> | null = null;
    try {
      if (!coveHere) await afterNear;
      const files = coveEarly ?? coveFiles();
      const rocks = async () => {
        if (onlyHere) return;
        const cliffsBuf = await files.cliffs.catch(without('cliffs'));
        // Golden's pebbles (s16): made here, drawn with the rock material, so they join with the cove pack
        await place(joins, 'pebbles', () => createPebbles(surfaceAt, rock));
        await yieldTask();
        if (cliffsMeta && cliffsBuf)
          await place(joins, 'cliffs', () => createCliffs(decodeCliffs(cliffsBuf, cliffsMeta), cliffsMeta, rock));
      };
      rocksIn = rocks();
      // elsewhere the cliffs come late, and the opening view may show a part of the grove's (the arch's scrub)
      if (coveHere) await rocksIn;
      const groveBuf = await files.grove;
      if (groveMeta && groveBuf) {
        const groveData = decodeGrove(groveBuf, groveMeta);
        const groveBaked = await runSliced(bakeGroveSteps(groveData, surfaceAt), SLICE_MS, yieldTask);
        const grove = createGrove(groveData, surfaceAt, light, groveBaked);
        // the arch's scrub crest (s51) shares the grove's shrub (plan M4 Task 3); s63 T8 (owner: the bushes "add some
        // unique aspect to blue hour"; s62 had them off): back, clipped lower by the wind
        const makeCaps = async () => {
          const caps = windClipped(await capsAt);
          if (!caps.length) throw new Error('no arch to stand on');
          return createCaps(grove, caps, await baked(bakeCapsSteps(grove, caps)));
        };
        if (onlyHere) {
          await place(joins, 'caps', makeCaps); // the arch's scrub is all of this pack that is seen
          await Promise.all(joins);
          return;
        }
        await place(joins, 'grove', () => grove);
        /** plants of a place's own, out of the mirror (each bakes them: 20-60 ms, the plateau's woods 0.8 s) */
        const props = async (
          name: string,
          stop: StopId,
          plants: Float32Array,
          groundAt: HeightAt,
          { mirror = false, crown, shown, far }: PropsLook = {},
        ) => {
          const bake = await baked(bakePropsSteps(grove, plants, groundAt, crown, far));
          return createGroveProps(grove, plants, groundAt, stop, name, mirror, crown, shown, far, bake);
        };
        // s63 T6: move 3's plateau woods: copses thickening toward the crater, trees along the burn (that flight only)
        await place(joins, 'plateau-woods', () =>
          props('plateau-woods', 'night', plateauWoods(drawn, course), drawn, { shown: streamShown }),
        );
        await yieldTask();
        await place(joins, 'approach-woods', () =>
          props('approach-woods', 'sunrise', approachWoods(drawn), drawn, { shown: approachShown, far: true }),
        );
        // Deep midnight's lone tree on the ridge's knoll (plan M6 Task 3)
        await place(joins, 'lonetree', () => createLoneTree(grove, ridgeGround));
        // Sunset's framing tree (plan M8 Task 3, D38)
        // out of the sea's mirror (s33, Task 16d: its reflection is hidden by the clifftop from Sunset's eye; R203)
        await place(joins, 'scrub', () => {
          const sunsetEye = [SHOTS.sunset.cam[0], SHOTS.sunset.cam[1]] as const;
          const frame = scrubInstances(sunsetEye, SHOTS.sunset.look[0], [...SUNSET_FRAME, ...SUNSET_SCRUB], surfaceAt);
          return props('scrub', 'sunset', frame, surfaceAt, { crown: { model: 0, trim: SUNSET_CROWN } });
        });
        await yieldTask(); // the lantern room draws between (s29)
        // shrubs clinging to the drops below Dusk's and Sunrise's eye (M8.5 #2 part 2), on the ground as drawn
        for (const site of cragSites.filter((s) => s.id === 'dusk' || s.id === 'sunrise')) {
          const name = `edge-${site.id}`;
          await place(joins, name, () => props(name, site.id, edgeScrub(drawn, site), drawn, { mirror: true }));
          await yieldTask();
        }
        // trees along Night's rim (plan M8 Task 7), each standing on the rim's top
        // and shrubs on the colonnade's ledge (M8.5 #9), in the same draw; out of the lagoon's mirror (R203, s27: its
        // soft reflection looks the same without them, which cost 0.8 ms at low)
        await place(joins, 'rimtrees', () => {
          const rim = new Float32Array([...rimTrees(shellTop), ...shellLedgePlants()]);
          const rimZ = new Map<string, number>();
          for (let i = 0; i < rim.length; i += 10) rimZ.set(`${rim[i + 1]},${rim[i + 2]}`, rim[i + 3] as number);
          return props('rimtrees', 'night', rim, (x, y) => rimZ.get(`${x},${y}`) ?? 0);
        });
        await yieldTask();
        await place(joins, 'caps', makeCaps);
      }
    } catch (error) {
      console.warn('the cove pack failed to load', error);
    }
    await rocksIn;
    await Promise.all(joins);
    giveUp(
      app,
      COVE_PACK.filter((n) => !later.has(n)),
    );
  })();
  const rockReady = (async () => {
    const joins: Promise<void>[] = [];
    try {
      const files = Promise.all([
        archMeta ? fetchBinary(archMeta.file) : null,
        stacksMeta ? fetchBinary(stacksMeta.file) : null,
      ]);
      files.catch(() => undefined); // its failure is handled where it is awaited
      await afterNear;
      const [archBuf, stacksBuf] = await files;
      // Blue hour's sea sparkle lights where the rock meets the water (plan M4 Task 1)
      const feet: Float32Array[] = [];
      const caps: Float32Array[] = [];
      if (archMeta && archBuf) {
        const parts = decodeArch(archBuf, archMeta);
        feet.push(waterline(parts.position, parts.index, archMeta));
        // its scrub crest (s51; off in s62, back in s63 T8)
        caps.push(capInstances(parts.position, parts.index, archMeta, 11));
        await place(joins, 'arch', () => createArch(parts, archMeta, rock));
      }
      if (stacksMeta && stacksBuf) {
        const parts = decodeStacks(stacksBuf, stacksMeta);
        feet.push(waterline(parts.position, parts.index, stacksMeta));
        // no scrub caps on the stacks (owner, s25: from Blue hour they read as specks floating over the tops); the
        // arch keeps its caps
        await place(joins, 'stacks', () => createStacks(parts, stacksMeta, rock));
      }
      capsFound(new Float32Array(caps.flatMap((c) => Array.from(c))));
      const all = new Float32Array(feet.reduce((n, a) => n + a.length, 0));
      feet.reduce((o, a) => (all.set(a, o), o + a.length), 0);
      await place(joins, 'plankton', () => createPlankton(all, reducedMotion));
    } catch (error) {
      console.warn('the headland rock failed to load', error);
    }
    await Promise.all(joins);
    giveUp(
      app,
      HEADLAND_PACK.filter((n) => !later.has(n)),
    );
    capsFound(new Float32Array(0)); // no rock, no caps (a second resolve is a no-op)
  })();
  // two waves: what the opening stop shows, then the rest (sharing the driver with far parts slowed the near ones)
  const stop = opening();
  for (const n of byName.keys()) app.baseNames.add(n);
  /** the packs' parts: Go on and a fade wait for them too */
  const packNames = onlyHere ? [] : [...COVE_PACK, ...HEADLAND_PACK].filter((n) => !app.failed.has(n));
  // (the sea sparkle shows by the hour wherever the visitor is; the others only at their own places)
  for (const n of packNames) (n === 'plankton' ? app.baseNames : app.placeNames).add(n);
  const order = partOrder([...byName.keys(), ...packNames.filter((n) => !soon.has(n))], stop);
  const here = order.filter((n) => byName.has(n) && hereStops.some((s) => PART_STOPS[n]?.has(s)));
  // each part's compile starts a frame after the last: started together, their shader building ran as one block
  // that froze the lantern room for 0.5 s (R216); the GPU still builds them side by side
  const staggered = async (names: string[], oneByOne = false) => {
    const started: Promise<void>[] = [];
    let since = performance.now();
    for (const n of names) {
      if (oneByOne) {
        // s51: a far part's compile (falls 2 s, cloud 3 s, outcrops 2 s on the laptop) dropped frames to 50 ms; begun at
        // a rest it costs a still view a few frames, begun in a move it stuttered the move. Wait for a rest, ≤ 20 s.
        const by = performance.now() + HOLD_FAR_MS;
        while (app.flying && performance.now() < by) await new Promise((r) => setTimeout(r, 100));
        await join(n);
        // B6 (s54): a breath between far compiles, so the rest's frames are not all spent on them (none while Go on
        // waits for them)
        for (let ms = 0; ms < FAR_BREATH_MS && !app.goWaiting; ms += 100) await new Promise((r) => setTimeout(r, 100));
        continue;
      }
      started.push(join(n));
      // cheap starts share a frame; once ~8 ms of building has run, the room gets its frame
      if (performance.now() - since > 8) {
        await yieldTask();
        since = performance.now();
      }
    }
    if (!oneByOne) nearBegun();
    await Promise.all(started);
  };
  performance.mark('boot:built');
  await staggered(here);
  if (onlyHere) {
    await Promise.all([rockReady, coveReady]);
    return;
  }
  // B2 (s54): the far wave starts once the loading screen has gone; started as the opening wave ended, its compiles kept
  // the world from running calm and froze the screen's exit (a 2-3 s frame as the aurora compiled)
  await farGate;
  await beforeFar();
  // S1 (s45): the rest one at a time. Started together they kept all four of the laptop's cores busy compiling (the GPU
  // process alone ~45 CPU-s), and the world ran at 10-25 fps while the visitor looked at Golden; one at a time leaves
  // the cores for drawing.
  await staggered(
    order.filter((n) => !here.includes(n)),
    true,
  );
  await Promise.all([rockReady, coveReady]);
}
