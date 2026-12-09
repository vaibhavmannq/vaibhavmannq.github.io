import { cameraPosition, densityFogFactor, dot, fog, mix, normalize, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { PerspectiveCamera, Scene, TextureLoader, Vector3 } from 'three/webgpu';
import { fetchBinary, fetchJson, loadManifest } from '../assets/loader';
import type { Manifest } from '../assets/manifest';
import { blankSky, createSkyStore, skyAmbients } from '../assets/skies';
import { projects } from '../content/projects';
import { fovFor, type Pose, poseAt, shortestYaw } from '../journey/camera';
import { buildTable, createFlight, type FlightFrame } from '../journey/flight';
import { flightKeys, lightFlow, uOfAt } from '../journey/flightPath';
import flightPaths from '../journey/flightPaths.json';
// s43b: the rides before IV → V, V → VI and VI → VII flew low (`?fp=old`, the owner's A/B)
import type { FlightPath } from '../journey/flights';
import { blendHours, HOURS } from '../journey/hours';
import { createLook, dragEnded, touchIntent } from '../journey/look';
import { follow, LEAD_SCREENS, rideMs } from '../journey/pace';
import { nearDistance, PARALLAX_RATE, parallaxOffset, parallaxWeight } from '../journey/parallax';
import { canSwap } from '../journey/passages';
import { REST_STILLS, REST_STOPS } from '../journey/scenes';
import { SHOTS } from '../journey/shots';
import { SPOT_WALK_MS, SPOTS, type SpotPath, sampleSpot, spotsAt, spotsOpen } from '../journey/spots';
import { STOPS, stopIndex } from '../journey/stops';
import { loadThread, saveThread } from '../journey/thread';
import { buildTrack, type FrameState, frameAt, nearestStop, type Track } from '../journey/timeline';
import { STOP_IDS, type StopId, toThree, type Vec3 } from '../journey/types';
import { createWalk } from '../journey/walk';
import { WIND_DEFAULTS } from '../journey/wind';
import { installLoadingScreen, LD_STALL_MS, type LoadingScreen, loadingOn, mayLeave, settled } from '../loading/screen';
import { mountFlightUi } from '../overlay/flightUi';
import { installHud } from '../overlay/hud';
import { createJumps, snapStops, targetFromLocation } from '../overlay/links';
import { installNightCursor } from '../overlay/nightCursor';
import { createProjectCard } from '../overlay/projectCard';
import { createRail } from '../overlay/rail';
import { createRide } from '../overlay/ride';
import { createStage } from '../overlay/stage';
import { DEFAULT_GOVERNOR, Governor } from '../quality/governor';
import { gpuHints, strongGpu } from '../quality/gpu';
import { ARRIVE_FROM, boostSettings, RestBoost } from '../quality/restBoost';
import { bootTier, TIERS, type Tier, type TierSettings } from '../quality/tiers';
import { aaFor, aaModesFor, cutBetween } from '../render/aa';
import { createPipeline, type Pipeline } from '../render/pipeline';
import { createScroll, type ScrollController } from '../scroll/scroll';
import { createTouchSnap, easeInOutSine } from '../scroll/touchSnap';
import { WORLD } from '../shared/base';
import { runSliced } from '../shared/slice';
import { createSound } from '../sound/engine';
import { mountSoundToggle } from '../sound/toggle';
import { createArch, createRockMaterial, decodeArch, type RimKey } from '../world/arch';
import { type AuroraData, createAurora } from '../world/aurora';
import { loadBakedMaps, nearTapsFor } from '../world/baked';
import { BOWL, bowlPrisms, createBowl, fallsLayout, ledgePlants, rimTrees } from '../world/bowl';
import { capInstances } from '../world/caps';
import { CAVE_NEW, caveLightSliced, caveLure, createCave, decodeCave, fungiLightSliced } from '../world/cave';
import { caveFloorSite, floorGeometry, fungiClusters, scatterFloor } from '../world/caveFloor';
import { createCliffs, decodeCliffs } from '../world/cliffs';
import { type CardMeta, cardAtlasTexture, cloudMapTexture, createCloudCards, fillCloudMap } from '../world/cloudCards';
import { createCloudSea, DECK_OUTER } from '../world/cloudSea';
import { coronaCurves, coronaShot } from '../world/corona';
import { COVE_SEEN_FROM } from '../world/cove';
import { cragPrisms, createCrags, edgeScrub, plateauOutcrops } from '../world/crags';
import { createDressing, decodeDressing } from '../world/dressing';
import { createFarStacks } from '../world/farStacks';
import {
  bakeGroveSteps,
  createCaps,
  createGrove,
  createGroveProps,
  createLoneTree,
  decodeGrove,
  SUNSET_CROWN,
  SUNSET_FRAME,
  SUNSET_SCRUB,
  scrubInstances,
} from '../world/grove';
import { GUST_TIMES, gustAt } from '../world/gust';
import {
  createDrawnHeightSampler,
  createHeightSampler,
  createSurfaceSampler,
  type Patch,
  patchCut,
  withPatch,
} from '../world/heights';
import { createLantern, LANTERN_AT } from '../world/lantern';
import { createDuskLanterns, SHALLOWS_AT } from '../world/lanterns';
import { createLife, lifeWeight } from '../world/life';
import {
  blacksMode,
  createLightUniforms,
  LIVE_CASTERS,
  LIVE_RECEIVERS,
  LIVE_SHADOWS,
  type LightUniforms,
  lightValues,
  shadowCascades,
} from '../world/light';
import { createMeadow, EYE_ONLY_LAYER, PLANT_STOPS } from '../world/meadow';
import { createMist } from '../world/mist';
import { createNearRocks, NEAR_ROCKS_ON } from '../world/nearRocks';
import { createNightLife, NIGHT_REEDS_ON, nightLure, nightWeight } from '../world/nightlife';
import type { WorldFrame, WorldPart } from '../world/part';
import { joinedShare, missingOnTheWay, openingParts, PART_STOPS, partOrder } from '../world/partOrder';
import {
  buildPassage,
  junctionVisible,
  openShell,
  PASSAGE_END,
  passageFrame,
  passageSite,
  shellSampler,
  WALK_DEPTH,
} from '../world/passage';
import { createPeaks } from '../world/peaks';
import { createPebbles } from '../world/pebbles';
import { createPlankton, planktonStirs, waterline } from '../world/plankton';
import { createProjectLanterns } from '../world/projectLanterns';
import { createRidge, ridgeHeight, scatterRidge } from '../world/ridge';
import { PLANT_STRIDE, scatterCoveSteps } from '../world/scatter';
import { createSea, heightTexture, SEA_MODE } from '../world/sea';
import { createSetStreamer, type SetStreamer } from '../world/setStreamer';
import { SET_PARTS, wantedSets } from '../world/sets';
import { createSky, type Sky } from '../world/sky';
import type { SkyMode } from '../world/skyClouds';
import { createSkylight, openRoof, roofAbove, SKYLIGHT } from '../world/skylight';
import { createSpotGlints } from '../world/spotGlints';
import { createStacks, decodeStacks, stacksMetaFor } from '../world/stacks';
import { STIR_N, STIR_SPACING, stir, waterHit } from '../world/stir';
import { loadSurfaces, scansFor } from '../world/surface';
import { baseGeometrySteps, createTerrain } from '../world/terrain';
import { scatterTussocks } from '../world/tussocks';
import { createVines, vineLeaves } from '../world/vines';
import { highSheetScale, loadVolHigh, loadVolNoise, volCloudsOn } from '../world/volClouds';
import { shellGeometrySteps, shellLedgePlants, shellTop, wallKind } from '../world/wallShell';
import { createWaterfall } from '../world/waterfall';
import { updateField, WIND_ON, wakeWater } from '../world/windField';
import { installBench } from './bench';
import { detectCapabilities } from './capabilities';
import { createLoop } from './loop';
import { readParams } from './params';

/** Sunset's place in the night (its near-field defocus, Task 16j). */
const SUNSET_INDEX = STOP_IDS.indexOf('sunset');
/**
 * How much of a stop's near-field defocus shows: all of it there, fading over the first and last 8 % of its rides (s34:
 * over the life layer's quarter it cost the phone ~1.7 fps on II → III, and a moving eye does not see a lens's blur).
 */
export function nearBlurWeight(s: { kind: string; a: number; b: number; t: number }, stop: number): number {
  const ss = (e0: number, e1: number, x: number) => {
    const u = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return u * u * (3 - 2 * u);
  };
  if (s.kind === 'stop') return s.a === stop ? 1 : 0;
  if (s.b === stop) return ss(0.92, 1, s.t);
  if (s.a === stop) return 1 - ss(0, 0.08, s.t);
  return 0;
}

/** What the overlay, the HUD and the benchmarks need from a running world (Tasks 12–14 add to it). */
export interface App {
  readonly track: Track;
  readonly scroll: ScrollController;
  readonly manifest: Manifest;
  readonly pipeline: Pipeline | null;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /** Journey position in screens; set by the benchmark to drive the camera without Lenis. */
  override: number | null;
  /** Where the camera is on the journey this frame, in screens (it follows the scroll with a top speed). */
  cameraU(nowMs: number): number;
  tier: Tier;
  setTier(t: Tier): void;
  /** Temporary (M8.5 #17, s24): settings laid over the tier's, to find the GPU's limit. `{}` restores the tier. */
  setQuality(q: Partial<TierSettings>): void;
  /** Parts by name, for the benchmarks' on/off switch. */
  readonly parts: Map<string, WorldPart>;
  /** s51: the flight is in a move this frame (far parts wait to compile until it rests). */
  flying: boolean;
  /** Parts held hidden by the benchmark (`__parts`). */
  partsOff: Set<string>;
  /** When each part joined the scene (performance.now ms), for the benchmarks. */
  readonly joined: Map<string, number>;
  /** The base's parts by name, once loadBase has built them (Go on waits for the next rest's). */
  baseNames: Set<string>;
  addPart(part: WorldPart, name: string): void;
  /** Takes a part out of the scene and the loop (a released close-up set); the caller disposes it. */
  removePart(part: WorldPart, name: string): void;
  /** Each place's close-up set, built on demand (world-to-100 Task 4); registered by loadBase. */
  readonly setBuilders: Map<StopId, () => Promise<[string, WorldPart][]>>;
  /** loadBase calls this once the builders are registered (or the base failed). */
  setsRegistered(): void;
  /** The close-up set streamer, once the world runs (bench `__sets`). */
  streamer: SetStreamer | null;
  /** Called after every rendered frame (HUD, overlay). */
  onFrame: ((frame: FrameState, nowMs: number, dtMs: number) => void)[];
  /** Show the renders at the stops (`?stills=off` and the HUD turn them off). */
  stills: boolean;
  /** Resolves when stage B (the world base) is in the scene. */
  stageB: Promise<void>;
  /** Per stop, the distance to the nearest thing in view (pointer parallax); 10 m until the ground has loaded. */
  nearM: number[];
  /** The ground as placements read it, once the base has loaded (the test flight follows it; `?flight=1`). */
  /** the fog of a cloud pass (F2), set each frame from the flight */
  heightAt?: (x: number, y: number) => number;
}

const html = document.documentElement;
/** How long past stage A the first view may wait for the opening stop's parts (plan M8 Task 5), ms. */
const REVEAL_WAIT_MS = 3000;
/** The hairline under the name (owner-sites: Originkit "Hairline Loader"): 0..1 of the first view loaded. */
/** The first view's load share, 0..1, as last shown. */
let loadShare = 0;
/** A visitor rests this long at a place before the next place's set is fetched. */
const REST_BEFORE_FETCH_MS = 1500;
/** Resolves on the next animation frame. */
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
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
const yieldTask = () =>
  new Promise<void>((resolve) => {
    yieldWaiting.push(resolve);
    yieldChannel.port2.postMessage(0);
  });
/** A build sliced for the lantern room (shared/slice.ts) runs this long before the browser may draw (s29 Task 7b). */
const SLICE_MS = 8;
/** s51: the longest a far part waits for the flight to rest before it compiles anyway (ms). */
const HOLD_FAR_MS = 20000;

/** Resolves once the flight rests (or after HOLD_FAR_MS): a compile begun in a move stutters it. */
async function atRest(app: App): Promise<void> {
  const by = performance.now() + HOLD_FAR_MS;
  while (app.flying && performance.now() < by) await new Promise((r) => setTimeout(r, 100));
}
/** ms between two far parts' compiles (B6, s54) */
const FAR_BREATH_MS = 300;
/** ms after the loading screen has gone before the far wave starts: the first caption fades in on smooth frames (B6) */
const FAR_AFTER_GONE_MS = 1500;
/** L13 (s45): the loading screen when `?ld=` asks for one (src/loading/screen.ts); null for the old path. */
let loadingScreen: LoadingScreen | null = null;
const showProgress = (share: number) => {
  loadShare = Math.max(loadShare, share);
  showHairline(share);
  loadingScreen?.progress(loadShare);
};
const showHairline = (share: number) =>
  document.getElementById('hairline')?.style.setProperty('--p', Math.min(1, Math.max(0, share)).toFixed(3));
const rad = (d: number) => (d * Math.PI) / 180;
const _look = new Vector3();

function aimCamera(camera: PerspectiveCamera, pose: Pose): void {
  camera.position.set(...pose.position);
  const coast: Vec3 = [
    Math.sin(rad(pose.yaw)) * Math.cos(rad(pose.pitch)),
    Math.cos(rad(pose.yaw)) * Math.cos(rad(pose.pitch)),
    Math.sin(rad(pose.pitch)),
  ];
  camera.lookAt(_look.copy(camera.position).add(new Vector3(...toThree(coast))));
  if (pose.roll) camera.rotateZ(rad(pose.roll));
  if (Math.abs(camera.fov - pose.fov) > 1e-4) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
}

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
function shadowRoles(part: WorldPart, name: string): void {
  if (!LIVE_SHADOWS) return;
  const cast = LIVE_CASTERS.test(name);
  const take = LIVE_RECEIVERS.test(name);
  if (cast || take)
    part.object.traverse((o) => {
      o.castShadow = cast;
      o.receiveShadow = take;
    });
}

async function compileFor(app: App, part: WorldPart, name: string): Promise<void> {
  shadowRoles(part, name);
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

/** Resolves once place `id`'s close-up set is shown (at once if it has none), or after `capMs`. */
function setShown(app: App, id: StopId | undefined, capMs: number): Promise<void> {
  if (!id || SET_PARTS[id].length === 0) return Promise.resolve();
  const by = performance.now() + capMs;
  return new Promise((resolve) => {
    const check = () => {
      if (app.streamer?.state(id) === 'shown' || performance.now() >= by) resolve();
      else requestAnimationFrame(check);
    };
    check();
  });
}

async function compileThenAdd(app: App, part: WorldPart, name: string): Promise<void> {
  try {
    await compileFor(app, part, name);
    app.addPart(part, name);
  } catch (error) {
    console.warn(`${name} failed to join`, error);
  }
}

interface EarlySea {
  heightsBuf: ArrayBuffer;
  heightMap: ReturnType<typeof heightTexture>;
  sea: ReturnType<typeof createSea>;
}

/** B3 (s55): fetch the heights and start the sea's compile beside stage A's: its shader is the load's long pole (5-9 s
 * cold). Three loads each, back to back: the world whole 1.6-2.9 s sooner. */
async function earlySea(app: App, light: LightUniforms): Promise<EarlySea | null> {
  try {
    const heightsBuf = await fetchBinary('base/heights.bin');
    const meta = app.manifest.base;
    const heightMap = heightTexture(new Uint16Array(heightsBuf), meta.heights);
    const sea = createSea(heightMap, meta.heights, light, TIERS[app.tier], SEA_MODE);
    // compiled now, joined by stage B as before (its compile there then finds the programs built)
    void compileFor(app, sea, 'sea-early').catch(() => undefined);
    return { heightsBuf, heightMap, sea };
  } catch {
    return null;
  }
}

async function loadBase(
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
): Promise<void> {
  const dressingMeta = app.manifest.base.dressing;
  const auroraMeta = app.manifest.base.aurora;
  const caveMeta = app.manifest.base.cave;
  const archMeta = app.manifest.base.arch;
  const stacksMeta = stacksMetaFor(app.manifest.base);
  const cliffsMeta = app.manifest.base.cliffs;
  const groveMeta = app.manifest.base.grove;
  // Opening on a cove stop, the cove pack (its cliffs and grove, 0.75 MB) is fetched with the base, not after it: on
  // 10 Mbit/s they joined 1.7 s after the ground and popped into Golden's first view (plan M8 Task 5).
  const coveFiles = () =>
    Promise.all([cliffsMeta ? fetchBinary(cliffsMeta.file) : null, groveMeta ? fetchBinary(groveMeta.file) : null]);
  const coveEarly = COVE_SEEN_FROM.has(opening()) ? coveFiles() : null;
  coveEarly?.catch(() => undefined); // its failure is handled where it is awaited
  // The baked light (Task 11): shadows and the sky's share; `?baked=off` leaves every place unshadowed (an A/B). A
  // failed download leaves it off too: the light is as before, never broken.
  // finer ground near places (Task 10; a 4 m patch over the cove): small (43 kB), with the base, since every plant and rock is placed from the
  // heights as it loads. `?patch=off` and a failed fetch leave the 8 m ground whole.
  const patchMetas = app.manifest.base.patches ?? [];
  const patchesLoaded: Promise<Patch[]> = Promise.all(
    patchMetas.map(async (p) => ({ q: new Uint16Array(await fetchBinary(p.file)), meta: p })),
  ).catch(() => []);
  const bakedMaps = (async () => {
    // the opening hour's pair before the first view, the other hours after it (Task 11e: −2.6 MB on a first visit)
    const m = await loadBakedMaps(WORLD, yieldTask, opening(), STOP_IDS);
    const first = m.order[0];
    const layer = first ? await m.loadHour(first) : -1;
    // the first upload must carry every layer (the empty ones are lit everywhere), not only the one just filled
    m.coarse.clearLayerUpdates();
    m.fine.clearLayerUpdates();
    return { ...m, layer };
  })().catch(() => null);
  const seaFirst = await early;
  const [heightsBuf, ringBuf, colour, dressingBuf, auroraData, groundTex] = await Promise.all([
    seaFirst ? seaFirst.heightsBuf : fetchBinary('base/heights.bin'),
    fetchBinary('base/ring.bin'),
    new TextureLoader().loadAsync(`${WORLD}base/colour.webp`),
    dressingMeta ? fetchBinary(dressingMeta.file) : null,
    auroraMeta ? fetchJson<AuroraData>(auroraMeta.file) : null,
    // the ground's close-up detail (Task 9): a failed download leaves the colour map alone, as before
    Promise.all([
      new TextureLoader().loadAsync(`${WORLD}base/ground.jpg`),
      new TextureLoader().loadAsync(`${WORLD}base/ground-macro.jpg`),
    ]).then(
      ([detail, macro]) => ({ detail, macro }),
      () => undefined,
    ),
  ]);
  // D78 (one flight, spec §2): the cave is removed: no set, no cut in the ground (its data stays until F6 deletes it)
  const caveShot = undefined as typeof SHOTS.beforedawn.cave | undefined;
  const meta = app.manifest.base;
  const heights = new Uint16Array(heightsBuf);
  const patches = await patchesLoaded;
  performance.mark('b:fetched');
  // every placement reads the ground with the patches laid over it, sampled as the base is
  const heightAt = withPatch(createHeightSampler(heights, meta.heights), patches, createHeightSampler);
  const surfaceWith = () => withPatch(createSurfaceSampler(heights, meta.heights), patches, createSurfaceSampler);
  app.nearM = STOPS.map((s) =>
    nearDistance(s.cam, s.landscape.yaw, s.landscape.pitch, fovFor(s.landscape.lens, 16 / 9), heightAt),
  );
  const cut = caveShot && caveMeta ? { x: caveShot.x, y: caveShot.y, rx: 12.2, ry: 10.2 } : undefined;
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
  if (scansFor(gpuHints(app.pipeline)))
    await loadSurfaces(`${WORLD}surfaces/`).catch((e) => console.warn('surfaces', e));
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
    cut,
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
  const shell =
    nightFalls && wallKind() === 'shell'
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
  // First light's far stacks and reef on the left horizon (s39)
  parts.push(['farStacks', createFarStacks()]);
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
  const plants = new Float32Array(cove.data.length + ridgePlants.length + tussocks.length);
  plants.set(cove.data);
  plants.set(ridgePlants, cove.data.length);
  plants.set(tussocks, cove.data.length + ridgePlants.length);
  await yieldTask(); // the lantern room may draw between build steps (R216)
  parts.push(['meadow', createMeadow({ data: plants, count: plants.length / PLANT_STRIDE }, light, app.camera)]);
  performance.mark('b:meadow');
  await yieldTask(); // the lantern room may draw between build steps (R216)
  // Crags on the bare faces a look-around reveals (M8.5 #2): basalt columns on the ground as drawn (D32), made here.
  const cragSites = STOPS.filter((s) => COVE_SEEN_FROM.has(s.id)).map((s) => ({
    id: s.id,
    x: s.cam[0],
    y: s.cam[1],
    yaw: s.landscape.yaw,
  }));
  for (const [i, site] of cragSites.entries()) {
    const prisms = cragPrisms(drawn, [site], 7 + i);
    if (prisms.length) parts.push([`crags-${site.id}`, createCrags(rock, prisms, site.id, STOP_IDS)]);
  }
  // s50: basalt outcrops on move 3's plateau round the crater (shown at Night and its moves)
  parts.push(['outcrops-night', createCrags(rock, plateauOutcrops(drawn), 'night', STOP_IDS)]);
  await yieldTask(); // the lantern room may draw between build steps (R216)
  // The life layer (plan M3 Task 6): gulls, bats, the flock, petals and dew in one sprite draw; First light's fish ring.
  parts.push(['life', createLife(light, surfaceWith(), reducedMotion)]);
  if (dressingMeta && dressingBuf) {
    const instances = decodeDressing(new Uint16Array(dressingBuf), dressingMeta, meta.heights);
    parts.push(['dressing', createDressing(instances, heightAt)]);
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
  // Before dawn's cave is its place's close-up set (world-to-100 Task 4, R211): fetched while resting at Midnight,
  // compiled off-screen, shown inside the ride's passage, released two places on.
  if (caveShot && caveMeta)
    app.setBuilders.set('beforedawn', async () => {
      const parts: [string, WorldPart][] = [];
      // built a step per frame (s28, phone: in one block it froze the arrival at Midnight for 552 ms)
      const steps: [string, number][] = [];
      let stepAt = performance.now();
      const breathe = async (name: string) => {
        steps.push([name, Math.round(performance.now() - stepAt)]);
        await nextFrame();
        stepAt = performance.now();
      };
      const caveBuf = await fetchBinary(caveMeta.file);
      stepAt = performance.now();
      const caveParts = decodeCave(caveBuf, caveMeta);
      await breathe('decode');
      // Before dawn starts deeper (plan M7 Task 1): a passage of columns behind the chamber, its back wall opened
      const site = passageSite(caveShot, SHOTS.beforedawn);
      const mouthOpen = caveParts.shell.open;
      caveParts.shell.open = openShell(caveParts.shell.position, mouthOpen, site);
      caveParts.shell.open = openRoof(caveParts.shell.position, caveParts.shell.open);
      parts.push(['skylight', createSkylight(caveShot, sky, roofAbove(caveParts.shell.position, SKYLIGHT))]);
      await breathe('shell');
      const passage = buildPassage(
        site,
        shellSampler(caveParts.shell.position, site),
        surface,
        caveShot.floor,
        caveShot,
      );
      await breathe('passage');
      const frame = passageFrame(site);
      const inPassage = (x: number, y: number) => {
        const s = frame.along(x - caveShot.x, y - caveShot.y);
        return s > 0 && s < PASSAGE_END + 1 && Math.abs(frame.lateral(x - caveShot.x, y - caveShot.y)) < 4;
      };
      // its floor: cobbles, boulders and column stumps (plan M7 Task 4)
      const floorStones = scatterFloor(
        caveFloorSite({
          ...frame,
          halfW: 2.6,
          passageEnd: PASSAGE_END,
          walkDepth: WALK_DEPTH,
          pool: { x: caveShot.pool.x - caveShot.x, y: caveShot.pool.y - caveShot.y, r: CAVE_NEW ? 3.7 : 3.2 },
        }),
        [-9.5, -26, 9.5, 9.5],
      );
      await breathe('floor');
      const stones = floorGeometry(floorStones);
      await breathe('stones');
      // the fungi in clusters (plan M7 Task 5), in place of cave.bin's ring along the floor's edge
      caveParts.fungi = fungiClusters({
        shell: caveParts.shell.position,
        passage,
        stones: floorStones,
        along: frame.along,
        lateral: frame.lateral,
      });
      await breathe('fungi');
      // vines on the mouth's lip (plan M7 Task 6), their own small draw
      parts.push(['vines', createVines(vineLeaves(caveParts.shell.position, mouthOpen, 2.9), caveShot, sky)]);
      await breathe('vines');
      const caveExtras = {
        passage,
        inPassage,
        mouthOpen,
        throughJunction: junctionVisible(site),
        alongOf: frame.along,
        stones,
        skylight: SKYLIGHT,
      };
      // the mouth's light, a slice of vertices per frame (s28: 529 ms in one block on the phone)
      const caveLit = await caveLightSliced(caveParts, caveExtras, nextFrame);
      await breathe('light');
      const fungiGlow = {
        shell: await fungiLightSliced(caveParts.shell.position, caveParts.fungi, nextFrame),
        floor: await fungiLightSliced(caveParts.floor.position, caveParts.fungi, nextFrame),
        passage: await fungiLightSliced(passage.position, caveParts.fungi, nextFrame),
        stones: await fungiLightSliced(stones.position, caveParts.fungi, nextFrame),
      };
      await breathe('glow');
      parts.push(['cave', createCave(caveParts, caveShot, sky, light, { ...caveExtras, light: caveLit, fungiGlow })]);
      await breathe('cave');
      (window as unknown as { __caveSteps?: [string, number][] }).__caveSteps = steps;
      return parts;
    });
  app.setsRegistered();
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
  const join = (name: string) => {
    const part = byName.get(name);
    return part ? compileThenAdd(app, part, name) : Promise.resolve();
  };
  // The headland pack (the arch and the stacks, 1.9 MB of rock) and the cove pack (its cliffs and grove, 0.7 MB) are
  // fetched after the base, so the ground and sea never wait for them, and a failed download costs only that pack
  // (final review I1).
  let capsFound: (caps: Float32Array) => void = () => undefined;
  const capsAt = new Promise<Float32Array>((resolve) => {
    capsFound = resolve;
  });
  const surfaceAt = surfaceWith();
  const coveReady = (async () => {
    try {
      const [cliffsBuf, groveBuf] = await (coveEarly ?? coveFiles());
      // Golden's pebbles (s16): made here, drawn with the rock material, so they join with the cove pack
      const joins: Promise<void>[] = [compileThenAdd(app, createPebbles(surfaceAt, rock), 'pebbles')];
      await yieldTask();
      if (cliffsMeta && cliffsBuf)
        joins.push(compileThenAdd(app, createCliffs(decodeCliffs(cliffsBuf, cliffsMeta), cliffsMeta, rock), 'cliffs'));
      if (groveMeta && groveBuf) {
        const groveData = decodeGrove(groveBuf, groveMeta);
        const groveBaked = await runSliced(bakeGroveSteps(groveData, surfaceAt), SLICE_MS, yieldTask);
        const grove = createGrove(groveData, surfaceAt, light, groveBaked);
        joins.push(compileThenAdd(app, grove, 'grove'));
        // Deep midnight's lone tree on the ridge's knoll (plan M6 Task 3)
        joins.push(compileThenAdd(app, createLoneTree(grove, ridgeGround), 'lonetree'));
        // Sunset's framing tree (plan M8 Task 3, D38)
        const sunsetEye = [SHOTS.sunset.cam[0], SHOTS.sunset.cam[1]] as const;
        const frame = scrubInstances(sunsetEye, SHOTS.sunset.look[0], [...SUNSET_FRAME, ...SUNSET_SCRUB], surfaceAt);
        // out of the sea's mirror (s33, Task 16d: its reflection is hidden by the clifftop from Sunset's eye; R203)
        const scrub = createGroveProps(grove, frame, surfaceAt, 'sunset', 'scrub', false, {
          model: 0,
          trim: SUNSET_CROWN,
        });
        joins.push(compileThenAdd(app, scrub, 'scrub'));
        await yieldTask(); // each grove prop bakes its own plants (20-60 ms): the lantern room draws between (s29)
        // shrubs clinging to the drops below Dusk's and Sunrise's eye (M8.5 #2 part 2), on the ground as drawn
        for (const site of cragSites.filter((s) => s.id === 'dusk' || s.id === 'sunrise')) {
          const name = `edge-${site.id}`;
          joins.push(compileThenAdd(app, createGroveProps(grove, edgeScrub(drawn, site), drawn, site.id, name), name));
          await yieldTask();
        }
        // trees along Night's rim (plan M8 Task 7), each standing on the rim's top
        // and shrubs on the colonnade's ledge (M8.5 #9), in the same draw; out of the lagoon's mirror (R203, s27: its
        // soft reflection looks the same without them, which cost 0.8 ms at low)
        const ledge = wallKind() === 'shell' ? shellLedgePlants() : ledgePlants(bowlPrisms());
        const rim = new Float32Array([...rimTrees(wallKind() === 'shell' ? shellTop : undefined), ...ledge]);
        const rimZ = new Map<string, number>();
        for (let i = 0; i < rim.length; i += 10) rimZ.set(`${rim[i + 1]},${rim[i + 2]}`, rim[i + 3] as number);
        const onRim = (x: number, y: number) => rimZ.get(`${x},${y}`) ?? 0;
        joins.push(compileThenAdd(app, createGroveProps(grove, rim, onRim, 'night', 'rimtrees', false), 'rimtrees'));
        await yieldTask();
        // the stacks' and the arch's scrub caps share the grove's shrub and material (plan M4 Task 3)
        joins.push(
          capsAt.then((caps) => (caps.length ? compileThenAdd(app, createCaps(grove, caps), 'caps') : undefined)),
        );
      }
      await Promise.all(joins);
    } catch (error) {
      console.warn('the cove pack failed to load', error);
    }
  })();
  // Blue hour's near rocks (plan world-to-100 Task 19g): off since s36's review (NEAR_ROCKS_ON); when on, made here with
  // the rock material, so they join at once; their waterline sparks join the plankton below
  const nearRocks = NEAR_ROCKS_ON ? createNearRocks(drawn, rock) : undefined;
  const nearJoined = nearRocks ? compileThenAdd(app, nearRocks.part, 'nearrocks') : Promise.resolve();
  const rockReady = (async () => {
    try {
      const [archBuf, stacksBuf] = await Promise.all([
        archMeta ? fetchBinary(archMeta.file) : null,
        stacksMeta ? fetchBinary(stacksMeta.file) : null,
      ]);
      const joins: Promise<void>[] = [];
      // Blue hour's sea sparkle lights where the rock meets the water (plan M4 Task 1)
      const feet: Float32Array[] = [];
      const caps: Float32Array[] = [];
      if (archMeta && archBuf) {
        const parts = decodeArch(archBuf, archMeta);
        feet.push(waterline(parts.position, parts.index, archMeta));
        caps.push(capInstances(parts.position, parts.index, archMeta, 11));
        joins.push(compileThenAdd(app, createArch(parts, archMeta, rock), 'arch'));
      }
      if (stacksMeta && stacksBuf) {
        const parts = decodeStacks(stacksBuf, stacksMeta);
        feet.push(waterline(parts.position, parts.index, stacksMeta));
        // no scrub caps on the stacks (owner, s25: from Blue hour they read as specks floating over the tops); the
        // arch keeps its caps
        joins.push(compileThenAdd(app, createStacks(parts, stacksMeta, rock), 'stacks'));
      }
      capsFound(new Float32Array(caps.flatMap((c) => Array.from(c))));
      const all = new Float32Array(feet.reduce((n, a) => n + a.length, 0));
      feet.reduce((o, a) => (all.set(a, o), o + a.length), 0);
      joins.push(compileThenAdd(app, createPlankton(all, reducedMotion, nearRocks?.ring), 'plankton'));
      await Promise.all(joins);
    } catch (error) {
      console.warn('the headland rock failed to load', error);
    }
    capsFound(new Float32Array(0)); // no rock, no caps (a second resolve is a no-op)
  })();
  // two waves: what the opening stop shows, then the rest (sharing the driver with far parts slowed the near ones)
  const stop = opening();
  const order = partOrder([...byName.keys()], stop);
  for (const n of byName.keys()) app.baseNames.add(n);
  const here = order.filter((n) => PART_STOPS[n]?.has(stop));
  // each part's compile starts a frame after the last: started together, their shader building ran as one block
  // that froze the lantern room for 0.5 s (R216); the GPU still builds them side by side
  const staggered = async (names: string[], oneByOne = false) => {
    const started: Promise<void>[] = [];
    let since = performance.now();
    for (const n of names) {
      if (oneByOne) {
        // s51: a far part's compile (falls 2 s, cloud 3 s, outcrops 2 s on the laptop) dropped frames to 50 ms; begun at
        // a rest it costs a still view a few frames, begun in a move it stuttered the move. Wait for a rest, ≤ 20 s.
        await atRest(app);
        await join(n);
        // B6 (s54): a breath between far compiles, so the rest's frames are not all spent on them
        await new Promise((r) => setTimeout(r, FAR_BREATH_MS));
        continue;
      }
      started.push(join(n));
      // cheap starts share a frame; once ~8 ms of building has run, the room gets its frame
      if (performance.now() - since > 8) {
        await yieldTask();
        since = performance.now();
      }
    }
    await Promise.all(started);
  };
  performance.mark('boot:built');
  await staggered(here);
  // opening at a place with a close-up set, that set compiles before the rest of the world (R211: it competed with the
  // second wave and missed the first view's 3 s cap at Before dawn)
  await setShown(app, stop, REVEAL_WAIT_MS);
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
  await Promise.all([rockReady, coveReady, nearJoined]);
}

/** Starts the site: the name is already on screen (index.html); the world fades in under it when ready. */
export async function boot(): Promise<App> {
  // the test flight (`?flight=1`, review after s45) starts in Sunset's meadow: open there so its parts load first
  // the flight (spec 2026-12-06 one flight, D78) starts on Golden's camera: open there so its parts load first
  if (!location.hash) history.replaceState(null, '', `${location.pathname}${location.search}#golden`);
  const caps = detectCapabilities();
  const params = readParams(location.search);
  // Phase 2 Task 14: how far the grade lifts the darkest pixels; `today` (owner D59, D63)
  const blacks = blacksMode(null);
  // the rest boost (Task 14b): on since the owner chose it on his phone (s31, D57); `?rest=off` turns it off
  const restBoost = new RestBoost(new URLSearchParams(location.search).get('rest') !== 'off');
  const track = buildTrack(STOPS);
  const trackEl = document.getElementById('track');
  if (trackEl) trackEl.style.height = `${(track.total + 1) * 100}lvh`;
  const scroll = createScroll();

  // The camera's place on the journey follows the scroll with damping and a top speed (Amendment 1 §7). Worked out
  // once per animation frame, so the overlay and the world, which run in two callbacks, agree.
  let camU = Number.NaN;
  let camAt = -1;
  let lastTarget = Number.NaN;
  const cameraU = (nowMs: number): number => {
    const target = scroll.progress() * track.total;
    // A jump of more than a screen in one frame that no wheel, key or finger made is a teleport (the browser restoring
    // a position on reload, a scrollbar drag, find in page): the camera jumps with it instead of flying there.
    const teleport =
      nowMs !== camAt && Math.abs(target - lastTarget) > 1 && nowMs - scroll.lastInputMs() > 250 && !scroll.gliding();
    lastTarget = target;
    if (Number.isNaN(camU) || caps.reducedMotion || teleport) camU = target;
    else if (nowMs !== camAt) camU = follow(track, camU, target, Math.min(0.1, Math.max(0, (nowMs - camAt) / 1000)));
    // not in the flight: the page has nothing to scroll there, and holding it near the camera slid the world up under
    // a dark band (s47 shots: 24–432 px)
    if (nowMs !== camAt && !document.documentElement.classList.contains('is-flight'))
      scroll.holdNear(camU / track.total, LEAD_SCREENS / track.total);
    camAt = nowMs;
    return camU;
  };
  scroll.onJump = (p) => {
    camU = p * track.total;
  };

  // The overlay runs from the first frame, GPU or not: labels, stills, rail, links, touch snap (spec §2).
  let appRef: App | null = null;
  const stage = createStage(STOPS);
  // the jump veil's opacity: close-up sets may swap behind it (passages.ts)
  let veil = 0;
  const jumps = createJumps(scroll, track, (opacity) => {
    veil = opacity;
    stage.setVeil(opacity);
  });
  const rail = createRail(document.getElementById('rail') as HTMLElement, STOPS, (i) => void jumps.go(i));
  /** Set by look-around when a touch turns the head; such a touch never snaps the scroll. */
  const gesture = { turned: false };
  createTouchSnap({
    progress: () => scroll.progress(),
    // A swipe that stops short carries on to the next place at the ride's pace, never cutting a flight short.
    glideTo: (p) => {
      const from = cameraU(performance.now());
      scroll.glideToProgress(p, true, Math.max(500, rideMs(track, from, p * track.total)));
    },
    stops: snapStops(track),
    enabled: () => params.p === undefined && !html.classList.contains('is-flight'),
    turnedHead: () => gesture.turned,
  });
  const target = targetFromLocation(location.hash, location.search);
  // A link to a place wins over the browser's restored position on reload.
  if (target >= 0 && 'scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (target >= 0) jumps.goNow(target);
  else if (params.p !== undefined) scroll.scrollToProgress(params.p, true);
  window.addEventListener('hashchange', () => {
    const next = targetFromLocation(location.hash, '');
    if (next >= 0) void jumps.go(next);
  });
  const ride = createRide(
    document.getElementById('ride') as HTMLButtonElement,
    STOPS,
    track,
    scroll,
    () => cameraU(performance.now()),
    // never in the flight: its → glided the old scroll under the world (s48: a dark band over the top of the screen)
    () => params.p === undefined && !html.classList.contains('is-flight'),
  );
  // Sound (plan M8 Task 9): silent until the visitor presses the toggle; it follows the places with or without a GPU.
  const sound = createSound();
  mountSoundToggle(document.getElementById('stage') as HTMLElement, sound);
  const overlayTick = (nowMs: number) => {
    scroll.raf(nowMs);
    const u = appRef?.override ?? cameraU(nowMs);
    ride.update(u);
    const state = frameAt(track, u, caps.reducedMotion);
    sound.frame(state);
    const nearest = nearestStop(track, u);
    stage.update(state, nearest, appRef?.stills ?? params.stills);
    rail.setCurrent(nearest);
    requestAnimationFrame(overlayTick);
  };
  requestAnimationFrame(overlayTick);

  const host = document.getElementById('world') as HTMLElement;
  const manifest = await loadManifest();
  const scene = new Scene();
  const camera = new PerspectiveCamera(45, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 14000);
  // the cove's plants draw for the eye but not in the water's mirror (meadow.ts, sea.ts)
  camera.layers.enable(EYE_ONLY_LAYER);
  let pipeline: Pipeline | null = null;
  // edge smoothing for the visit (Task 8): fixed once chosen, since a change of mode re-keys every shader (R38)
  const aaModes = aaModesFor(params.webgl ? 'webgl2' : 'webgpu', params.aa);
  const aaAt = (t: Tier) => aaFor(t, pipeline?.backend ?? 'webgpu', params.aa);
  if (!params.nogl) {
    try {
      pipeline = await createPipeline(host, params.webgl, params.gpu, { up: params.up, sharp: params.sharp }, aaModes);
      performance.mark('boot:pipeline');
    } catch (error) {
      console.warn('No GPU path; showing the stills.', error);
    }
  }
  if (!pipeline) html.classList.add('is-stills');
  // L13 (s45): the loading screen (index.html, src/loading/screen.ts) holds every visit until the opening stop is whole
  // and the world runs calm; `?ld=off` skips it. With no GPU path the stills show and the screen steps aside at once.
  if (pipeline && loadingOn(location.search)) loadingScreen = installLoadingScreen();
  else delete html.dataset.ld;
  // A phone may drop the GPU when the browser goes to the background (plan M8 Task 10; threejs-r186-notes §4): three
  // then stops drawing and the visitor would keep a frozen frame. The stills take over, as on a device with no GPU path
  // (WebGPU's device lost and WebGL2's context lost both arrive here).
  if (pipeline) {
    const r = pipeline.renderer as unknown as { onDeviceLost?: (info: unknown) => void };
    const own = r.onDeviceLost?.bind(r);
    r.onDeviceLost = (info) => {
      own?.(info);
      html.classList.add('is-stills');
      if (appRef) appRef.stills = true;
    };
  }

  const parts: WorldPart[] = [];
  let setsIn: () => void = () => undefined;
  const setsRegisteredP = new Promise<void>((resolve) => {
    setsIn = resolve;
  });
  const named = new Map<string, WorldPart>();
  let tier: Tier = params.tier ?? bootTier(caps);
  /** The tier the visit started at: the loading screen hands it back (s45: behind it the governor read the load's stalls
   *  as a weak device and halved the canvas). */
  const startTier: Tier = tier;
  /** set when the tier changes; the next frame throws away the temporal history */
  let tierChanged = false;
  let lastPose: Pose | null = null;
  // Loading hitches in the first seconds say nothing about the device (s04: the owner's phone fell to low in its first
  // second and stayed there), so the governor's first 3 s are not judged.
  const governor = new Governor(tier, { ...DEFAULT_GOVERNOR, warmupMs: 3000 });
  // M8.5 #17 (s24): `__quality` lays settings over the tier's (benchmarks).
  let quality: Partial<TierSettings> = {};
  // Upscaling (?up=1, M8.5 #17d) keeps the canvas at full size; the sea's mirror sizes from the canvas, so its share
  // shrinks by the tier's scale to keep the mirror's pixels (and cost) where they were.
  const settings = (t: Tier): TierSettings => {
    const s = { ...TIERS[t], ...quality };
    return (params.up || aaAt(t) === 'taau') && s.scale < 1 ? { ...s, reflect: s.reflect * s.scale } : s;
  };
  const applyTier = (t: Tier) => {
    if (t !== tier) performance.mark(`tier:${tier}>${t}`);
    if (t !== tier) tierChanged = true;
    tier = t;
    app.tier = t;
    pipeline?.setAa(aaAt(t));
    pipeline?.setTier(settings(t), caps.devicePixelRatio);
    for (const part of parts) part.setTier(settings(t));
  };
  const app: App = {
    track,
    scroll,
    manifest,
    pipeline,
    scene,
    camera,
    override: null,
    cameraU,
    tier,
    /** A tier picked by hand (HUD, benchmark): the governor takes it as its own (review I3). */
    setTier(t) {
      applyTier(t);
      governor.reset(t, performance.now());
    },
    setQuality(q) {
      quality = q;
      applyTier(tier);
    },
    parts: named,
    partsOff: new Set(),
    flying: false,
    joined: new Map(),
    baseNames: new Set(),
    addPart(part, name) {
      shadowRoles(part, name);
      parts.push(part);
      named.set(name, part);
      app.joined.set(name, performance.now());
      performance.mark(`join:${name}`);
      scene.add(part.object);
      part.setTier(settings(tier));
    },
    removePart(part, name) {
      const i = parts.indexOf(part);
      if (i >= 0) parts.splice(i, 1);
      if (named.get(name) === part) named.delete(name);
      app.joined.delete(name);
      scene.remove(part.object);
    },
    setBuilders: new Map(),
    setsRegistered: () => setsIn(),
    streamer: null,
    onFrame: [],
    stills: params.stills,
    stageB: Promise.resolve(),
    nearM: STOPS.map(() => 10),
  };
  appRef = app;

  const paths = flightPaths as FlightPath[];
  const ambients = skyAmbients(manifest);
  const light = createLightUniforms(shadowCascades(strongGpu(gpuHints(pipeline))));
  light.install(scene);
  const blank = blankSky();
  const skies = createSkyStore(manifest, blank, {
    mode: 'cards',
    onLoaded: (t) => {
      pipeline?.renderer.initTexture(t);
    },
  });
  // With no GPU nothing shows the skies, so jumps never wait for them (review I5).
  if (pipeline)
    jumps.ready = (i) => Promise.all([skies.ready(i), setShown(app, STOP_IDS[i], 3000)]).then(() => undefined);
  const mode: SkyMode = 'cards';
  // s43b: the volumetric clouds (`?sky=vol`): their noise arrives before the sky is built (8.5 MB; no cards with them)
  const volNoise = volCloudsOn() ? await loadVolNoise(`${WORLD}clouds/`).catch(() => null) : null;
  // s49: the volumetric high sheet alone over the cards (`?hs=`): its weather texture only (1 MB)
  const highNoise = !volNoise && highSheetScale() > 0 ? await loadVolHigh(`${WORLD}clouds/`).catch(() => null) : null;
  const sky = createSky(light, skies, blank, volNoise ?? highNoise);
  // Distance fades into the sky's own horizon colour, not a separate fog colour (see sky.ts horizonAt).
  // First light's mist (plan M3 Task 3) is height fog in the same colour, folded into the one fog: no draw, and the
  // mirror pass shows it because it renders this scene. Zero at every hour but First light and Sunrise.
  const mist = createMist();
  const haze = densityFogFactor(light.fogDensity);
  // s40 (Sunrise, finish plan §3 IX): Sunrise's fog is thinner (the arch and stacks crisp, hours.ts FOG_TRIM), so the
  // land kilometres out toward the sun showed as a flat plain. Looking toward a low sun the haze scatters forward and
  // far land goes into the glow (the render's right edge); away from it the air stays clear (the stacks, on the left).
  // Sunrise only (its weight is 0 everywhere else: the same fog).
  const toPx = positionWorld.sub(cameraPosition);
  const sunFlat = normalize(vec3(light.keyDir.x, 0, light.keyDir.z).add(vec3(0.0001, 0, 0)));
  const towardSun = smoothstep(0.2, 0.8, dot(normalize(vec3(toPx.x, 0, toPx.z).add(vec3(0.0001, 0, 0))), sunFlat));
  // s49 (s50's ask): and beyond ~2.5 km in every direction, so the far plain past the coast fades into the dawn haze
  // instead of a dark band along the horizon (move 4's descent)
  const far = smoothstep(500, 2600, toPx.length())
    .mul(towardSun)
    .max(smoothstep(2500, 6000, toPx.length()).mul(0.85))
    .mul(light.sunrise)
    .mul(0.92);
  // (s47: the cloud passes' fog and shell are gone, owner: "i don't like the concept of clouds at all")
  scene.fogNode = fog(
    sky.horizonAt(positionWorld.sub(cameraPosition)),
    haze.oneMinus().mul(mist.factor.oneMinus()).mul(far.oneMinus()).oneMinus(),
  );
  app.addPart(sky, 'sky');
  // Task 12 (s32, D58): the clouds, real cumulus cut from photos, standing in the world, lit by our sun; both textures
  // are built empty and filled when their files arrive (no shader rebuild), the cards fading in over a second
  if (mode === 'cards' && !volNoise) {
    const atlas = cardAtlasTexture();
    const cloudMap = cloudMapTexture();
    const cards = createCloudCards(light, atlas, (d, dark) => sky.colorAt(d, dark), cloudMap);
    app.addPart(cards, 'clouds');
    Promise.all([
      fillCloudMap(atlas, `${WORLD}sky/cards.png`),
      fillCloudMap(cloudMap, `${WORLD}sky/clouds.png`),
      fetch(`${WORLD}sky/cards.json`).then((r) => r.json() as Promise<CardMeta>),
    ]).then(
      ([, , meta]) => cards.ready(meta),
      (e: unknown) => console.warn('cloud cards failed to load', e),
    );
  }
  app.addPart(mist.part, 'mist');
  // Golden's paper lantern, the first near layer (plan M2.5 Task 7), and the glints of its spots: no download, so
  // they join with the first view.
  // Both are compiled before they join, so opening anywhere else they never compile mid-flight (final review M7).
  const lantern = createLantern();
  const LIVE_SPOTS = SPOTS;
  const glints = createSpotGlints(LIVE_SPOTS);
  // The lantern thread (plan M3 Task 5): the lantern claimed at Golden drifts among Dusk's and rests in First light's
  // shallows. Kept for this visit (sessionStorage; the accessor itself can throw in a locked-down browser).
  const store = (() => {
    try {
      return window.sessionStorage;
    } catch {
      return null;
    }
  })();
  const thread = loadThread(store);
  const duskLanterns = createDuskLanterns(caps.reducedMotion);
  // Night's project lanterns (plan M5 Task 5): one per project, and the visitor's among them once claimed.
  const projectLanterns = createProjectLanterns(caps.reducedMotion);
  projectLanterns.setCount(projects.length, thread.claimed);
  const card = createProjectCard(document.body, (open) => scroll.setLocked(open));
  const openProject = (i: number) => {
    const p = projects[i];
    if (p) card.open(p);
  };
  const lanternTwins = document.getElementById('lantern-twins');
  if (lanternTwins)
    for (const [i, p] of projects.entries()) {
      const b = document.createElement('button');
      b.className = 'spot';
      b.type = 'button';
      b.textContent = `Lift the lantern: ${p.title}`;
      b.addEventListener('click', () => openProject(i));
      b.addEventListener('focus', () => projectLanterns.setHover(i));
      b.addEventListener('blur', () => projectLanterns.setHover(-1));
      lanternTwins.append(b);
    }
  const [fl, sr] = [STOP_IDS.indexOf('firstlight'), STOP_IDS.indexOf('sunrise')];
  const shallows = createLantern({
    at: SHALLOWS_AT,
    // claimed or not (s47, owner: "add lantern from golden hour in sunrise too"): the ride ends on the lantern it
    // began with; from the whole flight into First light, so it is a far speck (~1 px) when it first draws
    inPlay: (s) =>
      (s.kind === 'stop' && (s.a === fl || s.a === sr)) ||
      (s.kind === 'flight' && (s.b === fl || s.a === fl || (s.a === sr && s.t < 0.5))),
    // dim at First light; at Sunrise the sun takes over, but it still reads at the last rest (s47: 0.3 was a speck)
    level: (s) => (s.kind === 'stop' ? (s.a === sr ? 0.5 : 0.6) : s.a === fl && s.b === sr ? 0.6 - 0.1 * s.t : 0.6),
  });
  const claimLantern = () => {
    lantern.claim();
    thread.claimed = true;
    saveThread(store, thread);
    duskLanterns.setMine(true);
    projectLanterns.setCount(projects.length, true);
  };
  if (thread.claimed) {
    lantern.claim();
    duskLanterns.setMine(true);
  }
  // Joined once the pipeline has its scene: before that its compile is a no-op, and a part hidden at the start (Dusk's
  // lanterns, the shallows lantern) then built its shaders on its first trip, mid-flight (s16: 150 ms into Dusk).
  // B1 (s54): stage A waits only for what Golden shows (its lantern); Dusk's lanterns (move 2), Night's project lanterns
  // and First light's shallows compile after the loading screen, before the far wave (with the spots' glints, which
  // belonged to the walks: Phase C decides whether they go).
  const joinNear = () => compileThenAdd(app, lantern, 'lantern');
  // s55: one at a time and only at a rest, as the far wave (Go on pressed at once, they froze move 1 for ~1.7 s)
  const joinLate = async () => {
    const late: [WorldPart, string][] = [
      [duskLanterns, 'lanterns'],
      [projectLanterns, 'projectLanterns'],
      [shallows, 'shallows'],
      [glints, 'spots'],
    ];
    for (const [part, name] of late) {
      await atRest(app);
      await compileThenAdd(app, part, name);
    }
  };
  const goldenCam = STOPS[0]?.cam ?? [0, 0, 0];
  /** ruling R3: the lantern is the nearest thing in Golden's view, so the parallax slides it ~3 % of the width */
  const lanternNear = Math.hypot(LANTERN_AT[0] - goldenCam[0], LANTERN_AT[1] - goldenCam[1]);
  let walk: { spot: SpotPath; startMs: number; durMs: number } | null = null;
  let walkW = 0;
  let spotPose: Pose | null = null;
  const startWalk = (spot: SpotPath | undefined) => {
    if (!spot || !LIVE_SPOTS.includes(spot) || !spotsOpen(walk !== null, walkW)) return;
    walk = { spot, startMs: performance.now(), durMs: SPOT_WALK_MS(spot) };
    glints.setWalking(true);
  };
  const spotsEl = document.getElementById('spots');
  const spotButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-spot]')];
  let twinsAt = -1;
  for (const b of spotButtons) b.addEventListener('click', () => startWalk(SPOTS.find((s) => s.id === b.dataset.spot)));
  const toScreen = (v: Vector3) => {
    const p = v.clone().project(camera);
    return [((p.x + 1) / 2) * window.innerWidth, ((1 - p.y) / 2) * window.innerHeight, p.z] as const;
  };
  window.__projectPx = () => projectLanterns.centres().map((c) => toScreen(c).slice(0, 2));
  window.__lanternPx = () => {
    const [x, y] = toScreen(lantern.centre);
    return [x, y];
  };
  /** Leave a spot: the camera eases back to the stop (a click on empty world, or Esc). */
  const endWalk = () => {
    if (!walk) return false;
    walk = null;
    return true;
  };
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') endWalk();
  });
  /** The project lantern under a screen point (within 55 px of its paper), or −1; the visitor's own opens nothing. */
  const projectAt = (x: number, y: number) => {
    if (!projectLanterns.object.visible) return -1;
    let best = -1;
    let bestD = 55;
    projectLanterns.centres().forEach((c, i) => {
      if (i >= projects.length) return;
      const [px, py, pz] = toScreen(c);
      const d = Math.hypot(px - x, py - y);
      if (pz < 1 && d < bestD) {
        best = i;
        bestD = d;
      }
    });
    return best;
  };
  /** A tap or click on the world: a glint starts its walk; the lantern becomes the visitor's; elsewhere, back. */
  const pick = (x: number, y: number) => {
    if (glints.object.visible)
      for (const g of glints.at) {
        if (!g.sprite.visible) continue;
        const [gx, gy, gz] = toScreen(g.position);
        if (gz < 1 && Math.hypot(gx - x, gy - y) < 40) {
          startWalk(g.spot);
          return true;
        }
      }
    if (lantern.object.visible) {
      const [lx, ly, lz] = toScreen(lantern.centre);
      if (lz < 1 && Math.hypot(lx - x, ly - y) < 60) {
        claimLantern();
        return true;
      }
    }
    const hit = projectAt(x, y);
    if (hit >= 0) {
      openProject(hit);
      return true;
    }
    endWalk();
    return false;
  };
  /** the flight rests at a scene (drags turn the head only then) */
  const flightResting = () => flightFrame?.phase === 'resting' || flightFrame?.phase === 'done';
  /** a click on the world that hit nothing (set by the flight below: at a rest it goes on) */
  let flightClick: () => void = () => {};

  /** the key light of each hour, for the controls' tint (s47): sun gold, sunset amber, dusk rose, blue hour violet,
   * night aurora green, midnight moon blue, before dawn lilac, first light pink, sunrise peach */
  const HOUR_TINT: readonly (readonly [number, number, number])[] = [
    [255, 206, 140],
    [255, 170, 120],
    [240, 160, 200],
    [176, 160, 255],
    [130, 240, 190],
    [160, 190, 255],
    [196, 170, 240],
    [255, 190, 210],
    [255, 210, 160],
  ];
  const startedAt = performance.now();
  let last: FrameState | null = null;

  // Pointer parallax (D28): a mouse or pen moves the view at once; touch scrolls, and gets tilt later (D27).
  const pointer: [number, number] = [0, 0];
  const slide: [number, number] = [0, 0];
  let touchAt: [number, number] | null = null;
  let pointerSeen = false;
  const ray = new Vector3();
  window.addEventListener(
    'pointermove',
    (event) => {
      const x = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const y = 1 - (event.clientY / Math.max(1, window.innerHeight)) * 2;
      // a finger on the water stirs it while it is down (plan M4 Task 1); it never moves the parallax
      if (event.pointerType === 'touch') {
        if (touchAt) touchAt = [x, y];
        return;
      }
      pointer[0] = x;
      pointer[1] = y;
      pointerSeen = true;
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => {
    pointer[0] = 0;
    pointer[1] = 0;
    pointerSeen = false;
  });
  window.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType !== 'touch') return;
      touchAt = [
        (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
        1 - (event.clientY / Math.max(1, window.innerHeight)) * 2,
      ];
    },
    { passive: true },
  );
  const lift = (event: PointerEvent) => {
    if (event.pointerType === 'touch') touchAt = null;
  };
  window.addEventListener('pointerup', lift, { passive: true });
  window.addEventListener('pointercancel', lift, { passive: true });

  // Look-around (plan M2.5 Task 6; Amendment 1 §6): drag on the world to turn the head. A mouse drags with the button
  // held; a touch drag turns the head when its first 12 px run more sideways than up or down (the world layer is
  // `touch-action: pan-y`, so the browser keeps vertical drags for scrolling and never scrolls on a sideways one).
  const look = createLook();
  let head = { yaw: 0, pitch: 0 };
  window.__look = () => ({ ...head });
  const worldLayer = document.getElementById('world');
  let grab: { id: number; x: number; y: number; touch: boolean; turning: boolean; moved: number } | null = null;
  window.addEventListener(
    'pointerdown',
    (event) => {
      gesture.turned = false; // every touch starts unclaimed, on the rail too (final review M10)
      if (!worldLayer?.contains(event.target as Node) || (event.pointerType === 'mouse' && event.button !== 0)) return;
      const touch = event.pointerType === 'touch';
      grab = { id: event.pointerId, x: event.clientX, y: event.clientY, touch, turning: !touch, moved: 0 };
    },
    { passive: true },
  );
  window.addEventListener(
    'pointermove',
    (event) => {
      if (!grab || event.pointerId !== grab.id) return;
      if (dragEnded(event.pointerType, event.buttons)) {
        grab = null;
        return;
      }
      const dx = event.clientX - grab.x;
      const dy = event.clientY - grab.y;
      if (!grab.turning) {
        const intent = touchIntent(dx, dy, flightResting());
        if (intent === 'wait') return;
        if (intent !== 'turn') {
          grab = null; // a vertical drag (the browser scrolls), or a sideways one mid-flight (the touch snap goes on)
          return;
        }
        grab.turning = true;
        gesture.turned = true;
      }
      grab.moved += Math.hypot(dx, dy);
      look.drag(dx, dy, Math.max(1, window.innerWidth));
      grab.x = event.clientX;
      grab.y = event.clientY;
    },
    { passive: true },
  );
  const letGo = (event: PointerEvent) => {
    if (grab && event.pointerId === grab.id) grab = null;
  };
  window.addEventListener(
    'pointerup',
    (event) => {
      if (grab && event.pointerId === grab.id && grab.moved < 6 && !pick(event.clientX, event.clientY)) flightClick();
      letGo(event);
    },
    { passive: true },
  );
  window.addEventListener('pointercancel', letGo, { passive: true });

  // Before dawn walks from deep in the passage toward the mouth while resting (plan M7 Task 2); `?walk=0..1` holds it
  // at one place for shots
  const dawnIndex = stopIndex('beforedawn');
  const stopWalk = createWalk(dawnIndex);
  const lurePointer: [number, number] = [0, 0];
  // The four scenes (vision D79/D80; journey/flight.ts, flightPath.ts): the flight rests at each scene until the viewer
  // goes on (Go on, a click, Space, Enter, →), goes back (Back, ←) or pauses a move (Pause, P, Esc). During a move the
  // pointer (or a tilted phone, or a finger held down) steers a little; holding a button, a finger or Space slows it.
  let flight: ReturnType<typeof createFlight> | null = null;
  let flightFrame: FlightFrame | null = null;
  let fadeSeen = 0;
  let holding = false;
  // the wind (`?wind`): arrow keys steer in its moves; each held key drifts its axis, released it stays
  const windKeys = { left: false, right: false, up: false, down: false };
  const windAxis: [number, number] = [0, 0];
  // the wind's steer as last set: kept when its source goes away (the pointer leaves, a finger lifts) and eased home
  // over WIND_HOME_S, so the camera never jumps back to the path (owner, D90: "jerks back to the original path")
  const windHeld: [number, number] = [0, 0];
  const WIND_HOME_S = 5;
  // a tilted phone steers by how far it turns from where it was when the move began (or the finger last lifted)
  let gamma: number | null = null;
  let gammaBase: number | null = null;
  // fingers down now: in the wind's moves one finger steers, two gust
  const touches = new Set<number>();
  /** TEMP `?wm=1,2`: which moves the wind steers (1 = Golden → the cove, 2 = across the water to the arch) */
  const windMoves = (new URLSearchParams(location.search).get('wm') ?? '1')
    .split(',')
    .map((m) => Number(m) - 1)
    .filter((m) => m >= 0);
  let finger: [number, number] | null = null;
  let tilt: number | null = null;
  let soundStarted = false;
  const flightUi = mountFlightUi();
  const openAt = Number(new URLSearchParams(location.search).get('rest') ?? '');
  // s49 (owner: "if you tap while it's loading it will automatically take you to the next scene"): nothing moves the
  // flight while the loading screen is up (a tap on it, or a key)
  const loadingUp = () =>
    html.classList.contains('is-ld-live') &&
    !html.classList.contains('is-ld-gone') &&
    !html.classList.contains('is-ld-open');
  // B2 (s54): Go on waits (GO_WAIT_MS at most, the button busy) for the parts the next move and rest show that the far
  // wave has not compiled yet; a fade already waits for its place the same way
  let goWaiting = false;
  const GO_WAIT_MS = 6000;
  const goOn = (): void => {
    if (loadingUp() || goWaiting) return;
    if (flight && !stillsWalk && flight.phase === 'resting' && flight.rest < flight.rests - 1) {
      const next = REST_STOPS[flight.rest + 1] ?? [];
      if (missingOnTheWay(app.baseNames, app.joined, next).length > 0) {
        goWaiting = true;
        const go = document.querySelector<HTMLElement>('.flight-go');
        go?.setAttribute('aria-busy', 'true');
        const by = performance.now() + GO_WAIT_MS;
        const poll = () => {
          if (missingOnTheWay(app.baseNames, app.joined, next).length > 0 && performance.now() < by) {
            window.setTimeout(poll, 100);
            return;
          }
          performance.mark('go:waited');
          go?.removeAttribute('aria-busy');
          goWaiting = false;
          goNow();
        };
        poll();
        return;
      }
    }
    goNow();
  };
  const goNow = () => {
    // the last rest's button flies again (owner, s47: "Go on, then Fly again, doesn't make sense")
    if (flight?.phase === 'resting' && flight.rest === flight.rests - 1) {
      flight.restart();
      return;
    }
    if (stillsWalk) {
      stillsWalk.goOn();
      return;
    }
    // reduced motion: the moves become cross-fades between the rests (vision)
    if (!(caps.reducedMotion ? flight?.crossOn() : flight?.goOn())) return;
    // the first Go on is the visitor's first gesture: the sound comes in with it (once; their choice after that)
    if (!soundStarted) {
      soundStarted = true;
      const soundButton = document.getElementById('sound');
      if (soundButton?.getAttribute('aria-pressed') !== 'true') soundButton?.click();
    }
  };
  flightClick = () => {
    if (flight?.phase === 'resting' || stillsWalk) goOn();
  };
  const goBack = () => (loadingUp() ? undefined : stillsWalk ? stillsWalk.back() : flight?.back());
  const togglePause = () => (loadingUp() ? undefined : flight?.togglePause());
  /** No GPU path (s48): the same controls walk one still per rest, cross-fading; captions and end card as in the world. */
  const stillsWalk = html.classList.contains('is-stills')
    ? (() => {
        let rest = Number.isInteger(openAt) ? Math.max(0, Math.min(REST_STILLS - 1, openAt)) : 0;
        const lastRest = REST_STILLS - 1;
        const tick = () => {
          flightUi.still(rest);
          flightUi.show({ phase: 'resting', rest, veil: 0, last: rest === lastRest });
          requestAnimationFrame(tick);
        };
        flightUi.ready();
        requestAnimationFrame(tick);
        return {
          goOn: () => {
            rest = rest >= lastRest ? 0 : rest + 1;
          },
          back: () => {
            rest = Math.max(0, rest - 1);
          },
        };
      })()
    : null;
  {
    html.classList.add('is-flight');
    // nothing scrolls in the flight: a position the browser restored from an earlier visit (or a key's scroll) slid
    // the world up under a dark band (s47 shots: 432 px)
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    // and whatever else moves the page (a glide, find in page), it goes straight back (s48)
    window.addEventListener('scroll', () => {
      if (window.scrollY !== 0) window.scrollTo(0, 0);
    });
    // the controls' style (owner, s47: matched with the world; s49: "as apple does", then picked icons only): the
    // the capsule with icons only (owner D85)
    html.dataset.ui = 'capsule';
    html.classList.add('ui-icons');
    scroll.setLocked(true);
    flightUi.on({
      goOn,
      back: goBack,
      pause: togglePause,
      again: () => (stillsWalk ? stillsWalk.goOn() : flight?.restart()),
    });
    // a control of its own (the buttons, the end card's link): its press and its Enter are its own
    const isControl = (e: Event) =>
      e.target instanceof Element &&
      e.target.closest('button, a[href], input, select, textarea, [role="button"]') !== null;
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') touches.add(e.pointerId);
      if (isControl(e) || flight?.phase !== 'moving') return;
      holding = !WIND_ON || e.pointerType !== 'touch' || touches.size >= 2;
      if (e.pointerType === 'touch' && (!WIND_ON || !finger))
        finger = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
    });
    window.addEventListener('pointermove', (e) => {
      if (finger && e.pointerType === 'touch')
        finger = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
    });
    for (const type of ['pointerup', 'pointercancel'] as const)
      window.addEventListener(type, (e) => {
        touches.delete(e.pointerId);
        if (WIND_ON && e.pointerType === 'touch' && touches.size > 0) {
          holding = false;
          return;
        }
        holding = false;
        finger = null;
        gammaBase = gamma;
      });
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!flight && !stillsWalk) return;
      // a focused control takes its own Enter and Space (Enter on the end card's link restarted the flight)
      if ((e.code === 'Enter' || e.code === 'Space') && isControl(e)) return;
      // the wind's moves: the arrows steer
      if (WIND_ON && flight?.phase === 'moving' && e.code.startsWith('Arrow')) {
        e.preventDefault();
        if (e.code === 'ArrowLeft') windKeys.left = true;
        if (e.code === 'ArrowRight') windKeys.right = true;
        if (e.code === 'ArrowUp') windKeys.up = true;
        if (e.code === 'ArrowDown') windKeys.down = true;
        return;
      }
      if (e.code === 'Space' && flight?.phase === 'moving') {
        e.preventDefault();
        if (!e.repeat) holding = true;
        return;
      }
      if (e.code === 'ArrowRight' || e.code === 'Enter' || e.code === 'Space') {
        if (e.repeat) return;
        e.preventDefault();
        goOn();
      } else if (e.code === 'ArrowLeft') {
        if (e.repeat) return;
        e.preventDefault();
        goBack();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (e.repeat) return;
        togglePause();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') holding = false;
      if (e.code === 'ArrowLeft') windKeys.left = false;
      if (e.code === 'ArrowRight') windKeys.right = false;
      if (e.code === 'ArrowUp') windKeys.up = false;
      if (e.code === 'ArrowDown') windKeys.down = false;
    });
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma !== null) tilt = Math.max(-1, Math.min(1, e.gamma / 30));
      gamma = e.gamma;
    });
  }
  // the controls' tint follows the light of the hour (owner, s47): the key colour of each hour, blended through rides
  let lastTint = '';
  // TEMP s53 (Stage 0 hour sheet): `?hour=0..8` lights the whole world at one stop's hour (STOP_IDS order), wherever
  // the camera is; the pose still comes from the flight. Remove once the sheet is judged.
  const HOUR_HOLD = Number(new URLSearchParams(location.search).get('hour') ?? Number.NaN);
  const holdHour = (st: FrameState): FrameState =>
    Number.isInteger(HOUR_HOLD) && HOUR_HOLD >= 0 && HOUR_HOLD < STOP_IDS.length
      ? { ...st, a: HOUR_HOLD, b: HOUR_HOLD, t: 0.5, hourWeight: 0, skyWeight: 0 }
      : st;
  const setHourTint = (st: FrameState) => {
    const a = HOUR_TINT[st.a] ?? HOUR_TINT[0];
    const b = HOUR_TINT[st.kind === 'flight' ? st.b : st.a] ?? a;
    const t = st.kind === 'flight' ? st.t : 0;
    const tint = a.map((v, i) => Math.round(v + ((b[i] as number) - v) * t)).join(' ');
    if (tint !== lastTint) {
      lastTint = tint;
      html.style.setProperty('--hour', tint);
    }
  };
  const flightSteer = (dtS = 0): [number, number] => {
    if (WIND_ON) {
      const kx = (windKeys.right ? 1 : 0) - (windKeys.left ? 1 : 0);
      const ky = (windKeys.up ? 1 : 0) - (windKeys.down ? 1 : 0);
      let src: [number, number] | null = null;
      if (kx || ky) {
        windAxis[0] = Math.max(-1, Math.min(1, windHeld[0] + kx * 0.8 * dtS));
        windAxis[1] = Math.max(-1, Math.min(1, windHeld[1] + ky * 0.8 * dtS));
        src = [windAxis[0], windAxis[1]];
      } else if (finger) src = [finger[0], finger[1]];
      else if (pointerSeen) src = [pointer[0], pointer[1]];
      else if (gamma !== null) {
        if (gammaBase === null) gammaBase = gamma;
        const dg = gamma - gammaBase;
        // a hand's tremble (~5°) steers nothing
        if (Math.abs(dg) > 5) src = [Math.sign(dg) * Math.min(1, (Math.abs(dg) - 5) / 25), windHeld[1]];
      }
      if (src) {
        windHeld[0] = src[0];
        windHeld[1] = src[1];
      } else {
        const k = Math.exp(-dtS / WIND_HOME_S);
        windHeld[0] *= k;
        windHeld[1] *= k;
      }
      return [windHeld[0], windHeld[1]];
    }
    if (finger) return [finger[0], finger[1] * 0.6];
    if (tilt !== null) return [tilt, 0];
    return pointerSeen ? [pointer[0], pointer[1] * 0.6] : [0, 0];
  };
  const frame = (nowMs: number, dtS: number): WorldFrame => {
    if (!flight && app.heightAt) {
      const table = buildTable(flightKeys(), app.heightAt, (at) => uOfAt(track, at), 0.5, lightFlow(track));
      flight = createFlight(
        table,
        WIND_ON && app.heightAt
          ? {
              wind: {
                opts: WIND_DEFAULTS,
                moves: windMoves,
                ground: app.heightAt,
                // the cove's first ~70 m run between the cliff and the headland's rock: ±6 m there, opening after;
                // move 2 keeps clear of the arch and stacks it ends at (no rock clearance yet): ±12 m over its last 250 m
                widthAt: (s: number) => {
                  const r = (window as unknown as { __rests?: number[] }).__rests ?? [];
                  const r2 = r[2] ?? Number.POSITIVE_INFINITY;
                  if (s > (r[1] ?? Number.POSITIVE_INFINITY)) {
                    const k = Math.min(1, Math.max(0, (r2 - 250 - s) / 150));
                    return 12 + (WIND_DEFAULTS.width - 12) * k;
                  }
                  const t = Math.min(1, Math.max(0, (s - 60) / 50));
                  return 6 + (WIND_DEFAULTS.width - 6) * t * t * (3 - 2 * t);
                },
              },
            }
          : {},
      );
      // tools only (shots): hold the flight at s metres; where the rests are
      const w = window as unknown as { __flightHold?: (s: number) => void; __rests?: number[] };
      w.__flightHold = (to) => flight?.holdAt(to);
      w.__rests = table.rests;
      // `?rest=N` opens on rest N (shots and checks)
      if (Number.isInteger(openAt) && openAt > 0) flight.jumpTo(openAt);
      flightUi.ready();
    }
    if (flight) {
      // a fade (Back, Fly again, a reduced-motion Go on) keeps its veil closed until the place it opens on is there
      if (flight.fadeId !== fadeSeen) {
        fadeSeen = flight.fadeId;
        const to = flight.fadeTarget;
        if (to !== null) {
          flight.hold();
          const id = fadeSeen;
          const stops = (REST_STOPS[to] ?? []).map((st) => STOP_IDS.indexOf(st));
          void Promise.race([
            Promise.all(stops.map((i) => jumps.ready(i))).catch(() => undefined),
            new Promise((r) => setTimeout(r, 4000)),
          ]).then(() => {
            if (flight?.fadeId === id) flight.release();
          });
        }
      }
      flightFrame = flight.step(dtS, flightSteer(dtS), holding, camera.aspect, (nowMs - startedAt) / 1000);
      if (WIND_ON) {
        if (flightFrame.phase === 'resting') {
          windAxis.splice(0, 2, 0, 0);
          windHeld.splice(0, 2, 0, 0);
          gammaBase = null;
        }
        const [px, py, pz] = flightFrame.pose.position;
        const agl = py - Math.max(0, app.heightAt?.(px, -pz) ?? 0);
        const ms = updateField(px, pz, agl, flightFrame.v, dtS, (flightFrame.pose.yaw * Math.PI) / 180);
        const w = window as unknown as { __wind?: { ms: number; agl: number } };
        w.__wind = { ms: w.__wind ? w.__wind.ms * 0.95 + ms * 0.05 : ms, agl };
      }
      app.override = flightFrame.u;
      (window as unknown as { __flight?: FlightFrame }).__flight = flightFrame;
      app.flying = flightFrame.phase === 'moving';
      flightUi.show({ ...flightFrame, last: flightFrame.rest === flight.rests - 1 });
    }
    const u = app.override ?? cameraU(nowMs);
    const state = holdHour(frameAt(track, u, caps.reducedMotion));
    setHourTint(state);
    const timeS = (nowMs - startedAt) / 1000;
    const walkS = stopWalk.step(state, dtS, caps.reducedMotion);
    const pose = poseAt(state, paths, camera.aspect, timeS, caps.reducedMotion, walkS);
    // A spot's walk (plan M2.5 Task 7): along its baked path at 1.2 m/s, eased at both ends; scrolling on leaves from
    // wherever you are, easing back to the journey's path.
    const here = walk && state.resting && state.a === stopIndex(walk.spot.stop);
    if (walk && !here) walk = null;
    if (walk) {
      // reduced motion: a cut to the spot, as jumps between places cut (final review M13)
      const k = caps.reducedMotion ? 1 : Math.min(1, (nowMs - walk.startMs) / walk.durMs);
      spotPose = sampleSpot(walk.spot, easeInOutSine(k), camera.aspect);
    }
    if (caps.reducedMotion) walkW = walk ? 1 : 0;
    else walkW += ((walk ? 1 : 0) - walkW) * (1 - Math.exp(-8 * dtS));
    const open = spotsOpen(walk !== null, walkW);
    glints.setWalking(!open);
    if (spotPose && walkW > 0.001) {
      const w = walkW;
      pose.position = [
        pose.position[0] + (spotPose.position[0] - pose.position[0]) * w,
        pose.position[1] + (spotPose.position[1] - pose.position[1]) * w,
        pose.position[2] + (spotPose.position[2] - pose.position[2]) * w,
      ];
      pose.yaw = shortestYaw(pose.yaw, spotPose.yaw, w);
      pose.pitch += (spotPose.pitch - pose.pitch) * w;
    }
    const twinsHidden = !(state.resting && spotsAt(state.a).some((sp) => LIVE_SPOTS.includes(sp)) && open);
    if (spotsEl && spotsEl.hidden !== twinsHidden) spotsEl.hidden = twinsHidden;
    if (!twinsHidden && twinsAt !== state.a) {
      // each stop offers its own spots (plan M3 Task 7)
      twinsAt = state.a;
      for (const b of spotButtons) b.hidden = SPOTS.find((s) => s.id === b.dataset.spot)?.stop !== STOP_IDS[state.a];
    }
    head = look.update(flightResting() && !caps.reducedMotion, dtS);
    pose.yaw += head.yaw;
    pose.pitch += head.pitch;
    if (!caps.reducedMotion) {
      const atStop = state.t < 0.5 ? state.a : state.b;
      // At Golden the lantern sets the slide: it moves ~3 % of the width (owner, s11; the sand at the frame's foot,
      // nearer, moves a little more). Elsewhere the nearest ground in view does.
      const near = atStop === 0 && !walk ? lanternNear : (app.nearM[atStop] ?? 10);
      const [right, up] = parallaxOffset(pointer, near, pose.fov, camera.aspect);
      const w = parallaxWeight(state);
      const k = 1 - Math.exp(-PARALLAX_RATE * dtS);
      slide[0] += (right * w - slide[0]) * k;
      slide[1] += (up * w - slide[1]) * k;
      // sideways in the camera's own frame (coast axes: right of yaw is (cos, -sin)); three.js: x, y up, z = -north
      const yaw = (pose.yaw * Math.PI) / 180;
      pose.position = [
        pose.position[0] + Math.cos(yaw) * slide[0],
        pose.position[1] + slide[1],
        pose.position[2] + Math.sin(yaw) * slide[0],
      ];
    }
    if (flightFrame) {
      pose.position = flightFrame.pose.position;
      // at a rest the viewer may look around a little (drag; look.ts), the head settling back when a move starts
      pose.yaw = flightFrame.pose.yaw + head.yaw;
      pose.pitch = flightFrame.pose.pitch + head.pitch;
      pose.fov = flightFrame.pose.fov;
      pose.roll = flightFrame.pose.roll ?? 0;
    }
    aimCamera(camera, pose);
    // a cut (a jump, a snap, a new drawing size) throws away the temporal history (Task 8, Review Focus 1, 2)
    if (lastPose && cutBetween(lastPose, pose, tierChanged)) pipeline?.resetHistory();
    tierChanged = false;
    lastPose = { ...pose, position: [...pose.position] };
    if (lantern.object.visible) {
      const [lx, ly] = toScreen(lantern.centre);
      const px = ((pointer[0] + 1) / 2) * window.innerWidth;
      const py = ((1 - pointer[1]) / 2) * window.innerHeight;
      lantern.setHover(Math.hypot(lx - px, ly - py) < 70);
    }
    // a project lantern lifts under the pointer (plan M5 Task 5), and the cursor says it can be opened (spec §10)
    if (projectLanterns.object.visible && pointerSeen && !card.isOpen) {
      const i = projectAt(((pointer[0] + 1) / 2) * window.innerWidth, ((1 - pointer[1]) / 2) * window.innerHeight);
      projectLanterns.setHover(i);
      if (worldLayer) worldLayer.style.cursor = i >= 0 ? 'pointer' : '';
    } else if (worldLayer?.style.cursor) worldLayer.style.cursor = '';
    // the lanterns' twins are reachable by keyboard while resting at Night
    const twinsOff = !(state.resting && STOP_IDS[state.a] === 'night');
    if (lanternTwins && lanternTwins.hidden !== twinsOff) lanternTwins.hidden = twinsOff;
    const hour = blendHours(
      HOURS[STOP_IDS[state.a] ?? 'golden'],
      HOURS[STOP_IDS[state.b] ?? 'golden'],
      state.hourWeight,
    );
    const ambA = ambients[state.a] ?? ambients[0];
    const ambB = ambients[state.b] ?? ambients[0];
    if (ambA && ambB) light.apply(lightValues(hour, ambA, ambB, state.skyWeight, blacks), camera.position);
    light.baked.uniforms.nearTaps.value = nearTapsFor(app.tier);
    // the wind's wake on night water (`?wind`): no foam where the plankton lights; the pointer that steers stirs it
    // (owner, s55: the plankton answers the pointer, not the wind's wake)
    const windHere =
      WIND_ON && flightFrame !== null && flightFrame.phase === 'moving' && windMoves.includes(flightFrame.rest);
    if (WIND_ON) wakeWater.value = 1 - Math.min(1, hour.plankton / 0.25);
    // Sea sparkle answers the pointer and a wading visitor's feet (plan M4 Task 1): stir where they meet the water.
    if (hour.plankton > 0.01) {
      // one stroke at a time: the feet while wading, else the pointer (both share the ring's last point)
      const at = touchAt ?? (pointerSeen ? pointer : null);
      if (walk && pose.position[1] < 1.6) {
        // the legs are a stride ahead of the eye (coast yaw: forward is (sin, cos) → three.js (sin, −cos))
        const yaw = (pose.yaw * Math.PI) / 180;
        stir(
          planktonStirs,
          pose.position[0] + Math.sin(yaw) * 0.9,
          pose.position[2] - Math.cos(yaw) * 0.9,
          timeS,
          1.4,
          0.6,
        );
      } else if (at) {
        const d = ray.set(at[0], at[1], 0.5).unproject(camera).sub(camera.position);
        const hit = waterHit([camera.position.x, camera.position.y, camera.position.z], [d.x, d.y, d.z]);
        if (hit) {
          const far = Math.hypot(hit[0] - camera.position.x, hit[1] - camera.position.z);
          // flying, the trail spreads with the speed so the ring holds about a second and a half of it
          const fly = windHere && flightFrame ? (flightFrame.v * 1.5) / STIR_N : 0;
          stir(planktonStirs, hit[0], hit[1], timeS, 1, Math.max(STIR_SPACING, far * 0.03, fly));
        }
      }
    }
    // Night's fireflies drift toward where the pointer (or a finger) meets the water (plan M5 Task 4)
    if (nightWeight(state) > 0.5) {
      const at = touchAt ?? (pointerSeen ? pointer : null);
      if (at) {
        const d = ray.set(at[0], at[1], 0.5).unproject(camera).sub(camera.position);
        const hit = waterHit([camera.position.x, camera.position.y, camera.position.z], [d.x, d.y, d.z]);
        if (hit && Math.hypot(hit[0] - camera.position.x, hit[1] - camera.position.z) < 40) {
          nightLure.x = hit[0];
          nightLure.z = hit[1];
          nightLure.atS = timeS;
        }
      }
    }
    // Before dawn's fungi brighten along the pointer's ray (plan M7 Task 5): up while it moves, fading over ~2 s
    const atDawn = state.a === dawnIndex || state.b === dawnIndex;
    const moved = pointerSeen && (pointer[0] !== lurePointer[0] || pointer[1] !== lurePointer[1]);
    lurePointer[0] = pointer[0];
    lurePointer[1] = pointer[1];
    if (atDawn && moved && !caps.reducedMotion) {
      const d = ray.set(pointer[0], pointer[1], 0.5).unproject(camera).sub(camera.position).normalize();
      caveLure.dir = [d.x, d.y, d.z];
      caveLure.energy += (1 - caveLure.energy) * (1 - Math.exp(-dtS / 0.3));
    } else caveLure.energy *= Math.exp(-dtS / 2);
    last = state;
    return { state, hour, pose, timeS, dtS };
  };

  if (pipeline) {
    const active = pipeline;
    active.setScene(scene, camera, light);
    applyTier(tier);
    const seaEarly = earlySea(app, light);
    const nearReady = joinNear();
    new ResizeObserver(() => {
      camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      active.resize(host.clientWidth, host.clientHeight);
    }).observe(host);

    // Stage A: the skies of the place the visit starts at (a link may open on any place), then a hidden warm-up frame,
    // then the fade-in (spec §12, review I2). A failed sky still fades in; the store retries.
    const start = frameAt(track, scroll.progress() * track.total, caps.reducedMotion);
    performance.mark('boot:stageA');
    await Promise.all([skies.ready(start.a), skies.ready(start.b), nearReady]).catch(() => undefined);
    performance.mark('boot:skies');
    const first = frame(performance.now(), 1 / 60);
    for (const part of parts) part.update(first);
    await active.warmUp();
    performance.mark('boot:warmup');
    // The first view waits for what the opening stop shows (plan M8 Task 5): the poster stays up while the ground, the
    // sea and that stop's packs join, so a first visit no longer sees the lantern over a bare plane and then the land
    // snap in. Capped, so a slow connection still gets the world; the hairline under the name shows the progress.
    // with no near rocks at Blue hour the reveal does not wait for them
    const wanted = openingParts(STOP_IDS[start.a] ?? 'golden').filter((n) => n !== 'nearrocks' || NEAR_ROCKS_ON);
    const revealBy = performance.now() + REVEAL_WAIT_MS;
    showProgress(0.3);

    // Close-up sets (world-to-100 Tasks 4–5): fetched ahead, compiled off-screen, shown and released in passages.
    const setNames = new Map<WorldPart, string>();
    const streamer = createSetStreamer({
      async fetchSet(id) {
        await setsRegisteredP;
        const build = app.setBuilders.get(id);
        if (!build) return [];
        const built = await build();
        for (const [n, p] of built) setNames.set(p, n);
        return built.map(([, p]) => p);
      },
      async compile(ps) {
        await Promise.all(ps.map((p) => compileFor(app, p, setNames.get(p) ?? 'set')));
      },
      add(ps) {
        for (const p of ps) app.addPart(p, setNames.get(p) ?? 'set');
      },
      remove(ps) {
        for (const p of ps) {
          app.removePart(p, setNames.get(p) ?? 'set');
          setNames.delete(p);
        }
      },
    });
    app.streamer = streamer;
    // the next place's set is fetched only after a rest of REST_BEFORE_FETCH_MS (s28, phone: fetching on arrival froze
    // the camera's last metres into Midnight)
    let restSince = -1;
    const updateSets = (state: FrameState) => {
      const nowMs = performance.now();
      if (!state.resting) restSince = -1;
      else if (restSince < 0) restSince = nowMs;
      const rested = state.resting && nowMs - restSince >= REST_BEFORE_FETCH_MS;
      const here = STOP_IDS[state.a];
      const own = state.kind === 'stop' && here !== undefined && SET_PARTS[here].length > 0;
      streamer.update(
        wantedSets(state, rested),
        canSwap(state, {
          reducedMotion: caps.reducedMotion,
          firstShown: html.classList.contains('is-scene-ready'),
          veil,
          ownSetMissing: own && streamer.state(here) !== 'shown',
        }),
      );
    };

    // the opening place's set is asked for now, not on the loop's first frame (R211: that came after the reveal)
    updateSets(start);

    const benchHeld = new Set<string>();
    let boostPrevT = 0.5;
    let boostPrevKind: FrameState['kind'] = 'stop';
    const loop = createLoop((nowMs, dtS) => {
      const f = frame(nowMs, dtS);
      updateSets(f.state);
      for (const part of parts) part.update(f);
      sound.eye(f.pose.position, f.pose.yaw);
      sound.gust(gustAt(f.timeS, GUST_TIMES).amp * lifeWeight(f.state, SUNSET_INDEX));
      for (const name of app.partsOff) {
        const held = named.get(name);
        if (held) held.object.visible = false;
      }
      // a part the benchmark lets go of is shown again (s22: parts that never set their own visibility stayed hidden,
      // so "each part off in turn" measured them off together); parts that decide their own visibility do so next frame
      for (const name of benchHeld) {
        if (app.partsOff.has(name)) continue;
        const was = named.get(name);
        if (was) was.object.visible = true;
        benchHeld.delete(name);
      }
      for (const name of app.partsOff) benchHeld.add(name);
      // the rest boost (Task 14b, `?rest=boost`): settled at a stop, the picture draws a step larger; decided before this
      // frame draws, so a ride's first frame is already back at the governor's tier
      // a ride's direction from two ride frames in a row (a departure's first frame follows a stop's t = 0.5)
      const fwd = f.state.t >= boostPrevT;
      const inRide = f.state.kind === 'flight' && boostPrevKind === 'flight';
      boostPrevT = f.state.t;
      boostPrevKind = f.state.kind;
      const arriving = inRide && (fwd ? f.state.t >= ARRIVE_FROM : f.state.t <= 1 - ARRIVE_FROM);
      const boostTo = restBoost.frame({
        resting: f.state.resting && f.state.kind === 'stop',
        arriving,
        stop: arriving && !fwd ? f.state.a : f.state.kind === 'flight' ? f.state.b : f.state.a,
        tier,
        frameMs: dtS * 1000,
        targetMs: loop.pacer.targetIntervalMs,
        nowMs,
      });
      if (boostTo !== null) {
        const s = boostSettings(settings(tier), tier, boostTo);
        pipeline?.setTier(s, caps.devicePixelRatio);
        for (const part of parts) part.setTier(s);
        loop.pacer.rearm();
      }
      // Sunset's near-field defocus (Task 16j), at its stop and fading over the rides in and out; looking down, the eye
      // focuses on the ground at its feet and the blur racks off (16l: the ground there melted into one dark tone)
      const lookingDown = Math.min(1, Math.max(0, (-4 - head.pitch) / 9));
      // (part-way: sharp, the nearest blades read as flat spikes)
      pipeline?.setNearBlur(
        nearBlurWeight(f.state, SUNSET_INDEX) * (1 - 0.65 * lookingDown * lookingDown * (3 - 2 * lookingDown)),
      );
      active.render();
      governor.setTargetInterval(loop.pacer.targetIntervalMs);
      // The governor rests while the benchmark drives the camera or the tier is pinned by `?tier=` (review I3).
      // The flight sets `app.override` every frame too: it drives the camera as a visitor's own journey, so the governor
      // runs then (s47: since F1 it never had, and this laptop sat at mid, 26 fps, through the cove).
      const flightDrives = flightFrame !== null && app.override === flightFrame.u;
      const resting = flightDrives ? flightFrame?.phase !== 'moving' : f.state.resting;
      if (
        !loop.pacer.resumed &&
        (app.override === null || flightDrives) &&
        params.tier === undefined &&
        restBoost.countsForGovernor()
      ) {
        // in the flight a slow device steps down at once, mid-move (motion hides it; the scroll journey waited for a stop)
        const change = governor.sample(dtS * 1000, nowMs, flightDrives || resting, !resting);
        if (change !== null) {
          applyTier(change);
          loop.pacer.rearm();
        }
      }
      for (const fn of app.onFrame) fn(f.state, nowMs, dtS * 1000);
    });
    loop.start(active.renderer);

    // Stage B: the world base (ground and sea), compiled off-screen before it joins the scene (spec §12).
    const opening = (): StopId =>
      STOP_IDS[last ? (last.kind === 'stop' || last.t < 0.5 ? last.a : last.b) : 0] ?? 'golden';
    performance.mark('boot:stageB');
    // B2: the far wave waits for the loading screen to go (and a breath after); with no screen it starts at once
    let openGate = () => {};
    const farGate = loadingScreen
      ? new Promise<void>((r) => {
          openGate = () => window.setTimeout(r, FAR_AFTER_GONE_MS);
        })
      : Promise.resolve();
    app.stageB = loadBase(
      app,
      sky,
      light,
      params.auroraActive,
      opening,
      caps.reducedMotion,
      farGate,
      joinLate,
      seaEarly,
    )
      .then(() => {
        performance.mark('gov:reset:base');
        governor.reset(app.tier, performance.now());
      })
      .catch((error: unknown) => console.warn('world base failed to load', error))
      .finally(() => app.setsRegistered());
    let lastWatch = performance.now();
    let lastStall = lastWatch;
    let wholeAt = -1;
    let calmMarked = false;
    const watchReveal = () => {
      const share = joinedShare(new Set(app.joined.keys()), wanted);
      showProgress(0.3 + 0.7 * share);
      // the loading screen waits for the whole opening stop (capped), then for the world to run calm, then plays its
      // exit over the world
      if (loadingScreen) {
        const now = performance.now();
        if (now - lastWatch > LD_STALL_MS) lastStall = now;
        lastWatch = now;
        if (share >= 1 && wholeAt < 0) {
          wholeAt = now;
          performance.mark('ld:whole');
          // s51: the audio device opens here, behind the screen, not in the first Go on (a 220 ms frame in move 1)
          sound.prepare();
        }
        // calm: no stall lately and no pipeline still building off the frame (nothing pops in after the exit)
        if ((pipeline?.pendingBuilds() ?? 0) > 0) lastStall = now;
        const calm = wholeAt >= 0 && settled(now, lastStall, wholeAt);
        if (calm && !calmMarked) {
          calmMarked = true;
          performance.mark('ld:calm');
        }
        if (mayLeave(now, share) && (calm || share < 1)) {
          performance.mark('ld:leave');
          // the work that waits for the first view (the other hours' light maps) starts once the screen has gone, so
          // its uploads do not stall the hand-off (s45: a 2.6 s freeze as the exit began)
          void loadingScreen.leave().then(() => {
            html.classList.add('is-scene-ready');
            openGate();
            // the load's stalls say nothing about the device: start judging it now, from the tier the visit began at
            if (params.tier === undefined) {
              if (app.tier < startTier) applyTier(startTier);
              performance.mark('gov:reset:whole');
              governor.reset(app.tier, performance.now());
            }
          });
        } else requestAnimationFrame(watchReveal);
        return;
      }
      if (share >= 1 || performance.now() >= revealBy) html.classList.add('is-scene-ready');
      else requestAnimationFrame(watchReveal);
    };
    watchReveal();
  } else {
    void joinNear();
    void joinLate();
  }
  void last;
  installBench(app);
  if (params.hud) installHud(app);
  // the night cursor (plan M8 Task 8): a glow with a short trail in the night hours, mouse only
  const nightCursor = installNightCursor();
  if (nightCursor) app.onFrame.push((state, _now, dtMs) => nightCursor.update(state, dtMs));
  // Development only: the running app, for checks from the browser console and the headed test browser.
  if (import.meta.env.DEV) (window as unknown as { __app: App }).__app = app;
  return app;
}
