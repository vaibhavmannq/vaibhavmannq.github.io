import { cameraPosition, densityFogFactor, dot, fog, normalize, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { PerspectiveCamera, Scene, Vector3 } from 'three/webgpu';
import { fetchEarly, fetchJson, loadManifest, OPTIONAL } from '../assets/loader';
import type { Manifest } from '../assets/manifest';
import { blankSky, createSkyStore, skyAmbients } from '../assets/skies';
import { worldUrl } from '../assets/worldUrl';
import { projects } from '../content/projects';
import { type Pose, poseAt } from '../journey/camera';
import { buildTable, createFlight, type FlightFrame } from '../journey/flight';
import { flightKeys, lightFlow, uOfAt } from '../journey/flightPath';
import flightPaths from '../journey/flightPaths.json';
// s43b: the rides before IV → V, V → VI and VI → VII flew low (`?fp=old`, the owner's A/B)
import type { FlightPath } from '../journey/flights';
import { OWN_HOUR } from '../journey/hourDial';
import { blendHours, HOURS } from '../journey/hours';
import { createLook, dragEnded, touchIntent } from '../journey/look';
import { REST_STOPS } from '../journey/scenes';
import { STOPS } from '../journey/stops';
import { loadThread, saveThread } from '../journey/thread';
import { buildTrack, type FrameState, frameAt, stopCentre, type Track } from '../journey/timeline';
import { STOP_IDS, type StopId, toThree, type Vec3 } from '../journey/types';
import { hourPos, parseHour, softHour, type When, whenAt, whenOf } from '../journey/when';
import { installLoadingScreen, type LoadingScreen, loadingOn } from '../loading/screen';
import { CAPTION_DELAY, mountFlightUi } from '../overlay/flightUi';
import { mountHourUi } from '../overlay/hourUi';
import { openingRest } from '../overlay/links';
import { installNightCursor } from '../overlay/nightCursor';
import { mountPostcard, postcardScale } from '../overlay/postcard';
import { createProjectCard } from '../overlay/projectCard';
import { DEFAULT_GOVERNOR, Governor } from '../quality/governor';
import { gpuHints, strongGpu } from '../quality/gpu';
import { ARRIVE_FROM, boostSettings, RestBoost } from '../quality/restBoost';
import { bootTier, TIERS, type Tier, type TierSettings } from '../quality/tiers';
import { aaFor, aaModesFor, cutBetween } from '../render/aa';
import { createPipeline, type Pipeline } from '../render/pipeline';
import { primeLibraryFunctions } from '../render/prime';
import { createSound } from '../sound/engine';
import { mountSoundToggle, soundRefused } from '../sound/toggle';
import { HELD_HOUR, JOIN_REST, joinWeight, rideInHour, rideOutHour, TO_ROCK_M } from '../walk/join';
import { askForLight, nearTapsFor } from '../world/baked';
import { compileThenAdd, earlySea, loadBase, shadowRoles } from '../world/build';
import { type CardMeta, cardAtlasTexture, cloudMapTexture, createCloudCards, fillCloudMap } from '../world/cloudCards';
import { GUST_TIMES, gustAt } from '../world/gust';
import { createLantern } from '../world/lantern';
import { createDuskLanterns, SHALLOWS_AT } from '../world/lanterns';
import { lifeWeight } from '../world/life';
import { createLightUniforms, lightValues, shadowCascades } from '../world/light';
import { EYE_ONLY_LAYER } from '../world/meadow';
import { createMist } from '../world/mist';
import { fireflyWeight, nightLure } from '../world/nightlife';
import { openingFiles } from '../world/openingFiles';
import type { WorldFrame, WorldPart } from '../world/part';
import { missingAt, missingOnTheWay, openingParts } from '../world/partOrder';
import { planktonStirs } from '../world/plankton';
import { createProjectLanterns } from '../world/projectLanterns';
import { createSky } from '../world/sky';
import { STIR_SPACING, stir, waterHit } from '../world/stir';
import { SURFACE_FILES, scansFor } from '../world/surface';
import { highSheetScale, loadVolHigh } from '../world/volClouds';
import { detectCapabilities } from './capabilities';
import { watchGpuLoss } from './gpuLoss';
import { createInput, isControl } from './input';
import { createLoop } from './loop';
import { readParams } from './params';
import { watchReveal } from './reveal';
import { mountStillsPage, walkStills } from './stills';

/** Frames a postcard draws before the one it keeps: the temporal smoothing starts again at the new size (s66). */
const SHOT_FRAMES = 12;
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
  readonly manifest: Manifest;
  readonly pipeline: Pipeline | null;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /** Journey position in screens: the flight's, or the benchmark's; null before the flight exists. */
  override: number | null;
  /**
   * s61: the flight's own controls, for the measuring tools (bench.ts): the flight places the camera from its path, so
   * `override` alone moves nothing while it runs. Rests and length in metres; null before the flight exists.
   */
  flightCtl: {
    readonly rests: readonly number[];
    readonly length: number;
    holdAt(s: number): void;
    jumpTo(i: number): void;
  } | null;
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
  /** Parts that will not join (a file or a shader failed): the first view, Go on and the hour bar do not wait for them. */
  readonly failed: Set<string>;
  /** The base's parts by name, once loadBase has built them (Go on waits for the next rest's). */
  baseNames: Set<string>;
  /** The same for the parts that show only at their own places, whatever the hour: Go on and a fade wait for these too. */
  placeNames: Set<string>;
  addPart(part: WorldPart, name: string): void;
  /** Go on is waiting for parts still being made (the far wave then takes no breaths between them). */
  goWaiting: boolean;
  /** Plants for a later place are being made in the page's spare time: frames late for that say nothing about the device. */
  baking: boolean;
  /** Called after every rendered frame (HUD, overlay). */
  onFrame: ((frame: FrameState, nowMs: number, dtMs: number, when: When) => void)[];
  /** Show the renders at the stops (`?stills=off` and the HUD turn them off). */
  stills: boolean;
  /** Resolves when stage B (the world base) is in the scene. */
  stageB: Promise<void>;
  /** The ground as placements read it, once the base has loaded (the test flight follows it; `?flight=1`). */
  /** the fog of a cloud pass (F2), set each frame from the flight */
  heightAt?: (x: number, y: number) => number;
}

const html = document.documentElement;
/** How long past stage A the first view may wait for the opening stop's parts (plan M8 Task 5), ms. */
const REVEAL_WAIT_MS = 3000;
/** How long the first view's setup waits for the opening sky at most (behind the loading screen), ms. */
const SKY_WAIT_MS = 15000;
/** The first view's load share, 0..1, as last shown. */
let loadShare = 0;
/** ms after the loading screen has gone before the far wave starts: the first caption fades in on smooth frames (B6) */
const FAR_AFTER_GONE_MS = 1500;
/** L13 (s45): the loading screen when `?ld=` asks for one (src/loading/screen.ts); null for the old path. */
let loadingScreen: LoadingScreen | null = null;
const showProgress = (share: number) => {
  loadShare = Math.max(loadShare, share);
  loadingScreen?.progress(loadShare);
};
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

/** Starts the site: the name is already on screen (index.html); the world fades in under it when ready. */
export async function boot(): Promise<App> {
  // the test flight (`?flight=1`, review after s45) starts in Sunset's meadow: open there so its parts load first
  // the flight (spec 2026-12-06 one flight, D78) starts on Golden's camera: open there so its parts load first
  const caps = detectCapabilities();
  const params = readParams(location.search);
  // `?walk` (src/walk/): its code is its own chunk, asked for only here; null for every other visit
  const walkKit = params.walk ? await import('../walk/walk') : null;
  /** the walk is all there is (`?walk`); with `?walk=ride` it is the arch's place in the whole Coast (walk/join.ts) */
  const alone = params.walk === 'alone';
  const joined = params.walk === 'ride';
  // the rest boost (Task 14b): on since the owner chose it on his phone (s31, D57); `?boost=off` turns it off (`?rest=`
  // is the rest a flight opens at)
  const restBoost = new RestBoost(new URLSearchParams(location.search).get('boost') !== 'off');
  const track = buildTrack(STOPS);
  // The rest the visit opens on (overlay/links.ts). s66: the world is made ready for that place too. Before, an address
  // with no hash was given `#golden` here and Golden was made ready while `?rest=N` stood the flight elsewhere: the
  // loading screen waited for Golden's parts, they waited for the screen to go, and only its 45 s cap let the visitor in
  // (47 s on the owner's phone; 11 s at Golden)
  const openQ = new URLSearchParams(location.search);
  const openAt = walkKit && alone ? walkKit.WALK_REST : openingRest(location.search, location.hash);
  const openU = stopCentre(track, OWN_HOUR[openAt] ?? 0);
  /** the stops whose parts the first view waits for, past the one it stands at: the rest's places and the link's hour */
  const openStops: StopId[] = [...(REST_STOPS[openAt] ?? [])];
  const openHour =
    walkKit && (alone || (joined && openAt === JOIN_REST)) ? walkKit.WALK_HOUR : parseHour(openQ.get('hour'));
  // (the walk's hour lends the arch its light only: the parts Sunset's own meadow shows are not in its view)
  if (openHour !== null && !(walkKit && openAt === JOIN_REST))
    for (const h of [Math.floor(openHour), Math.ceil(openHour)]) openStops.push(STOP_IDS[h] ?? 'golden');
  let appRef: App | null = null;
  // Sound (plan M8 Task 9): silent until the visitor presses the toggle; it follows the places with or without a GPU.
  const sound = createSound();
  const soundButton = mountSoundToggle(document.getElementById('stage') as HTMLElement, sound);
  /** the hour the world shows (s62): the sound's hour bed follows it while the world is drawn */
  let shownWhen: When | null = null;
  const overlayTick = () => {
    const st = frameAt(track, appRef?.override ?? openU, caps.reducedMotion);
    sound.frame(shownWhen ? { ...st, when: shownWhen } : st);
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
  const openState = frameAt(track, openU, caps.reducedMotion);
  /** the hour the visit opens at: the link's, or the place's own */
  const openWhen = openHour !== null && openState.kind === 'stop' ? whenAt(openHour) : whenOf(openState);
  const openStop = STOP_IDS[openState.a] ?? 'golden';
  /** the parts the first view waits for */
  const wantedParts = openingParts(openStop, ...openStops);
  let lightAsked: ReturnType<typeof askForLight> | undefined;
  // What the opening view is made of, all asked for at once, the sky's and the sea's first. Each file used to wait until
  // the code before its own had run; now that code finds it arrived, or on its way (loader.ts fetchEarly). Nothing is
  // built sooner or in another order.
  const askForFiles = (p: Pipeline) => {
    const files = openingFiles(manifest.base, wantedParts, alone);
    const firstIn = fetchEarly(files.first);
    const landIn = fetchEarly(files.then, firstIn);
    lightAsked = askForLight(
      openHour === HELD_HOUR && walkKit && openAt === JOIN_REST ? 'sunset' : openStop,
      STOP_IDS,
      firstIn,
    );
    lightAsked.catch(() => undefined); // its failure is handled where it is awaited (loadBase)
    const scans = scansFor(gpuHints(p)) ? SURFACE_FILES : [];
    void fetchEarly(
      scans.map((path) => ({ path, options: OPTIONAL })),
      landIn,
    );
  };
  if (!params.nogl) {
    try {
      pipeline = await createPipeline(host, params.webgl, params.gpu, { up: params.up, sharp: params.sharp }, aaModes);
      performance.mark('boot:pipeline');
      askForFiles(pipeline);
      // Stage B1 (s58): the noise functions built once first, so each shader graph gets one WGSL text and one compile
      // (render/prime.ts)
      await primeLibraryFunctions(pipeline.renderer, camera);
      performance.mark('boot:prime');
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
  // then stops drawing and the visitor would keep a frozen frame. The page starts again on its stills, as on a device with
  // no GPU path (gpuLoss.ts).
  if (pipeline) watchGpuLoss(pipeline.renderer, () => flightFrame?.rest ?? openAt);

  let flightFrame: FlightFrame | null = null;
  const parts: WorldPart[] = [];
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
    // TEMP s61 (Phase D): `?fsr` keeps the canvas full size too, so the mirror shrinks with the scene as for `?up`
    const fsr = new URLSearchParams(location.search).has('fsr');
    return (params.up || fsr || aaAt(t) === 'taau') && s.scale < 1 ? { ...s, reflect: s.reflect * s.scale } : s;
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
    manifest,
    pipeline,
    scene,
    camera,
    override: null,
    flightCtl: null,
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
    failed: new Set(),
    baseNames: new Set(),
    placeNames: new Set(),
    goWaiting: false,
    baking: false,
    addPart(part, name) {
      shadowRoles(part, name, pipeline?.liveShadows === true);
      parts.push(part);
      named.set(name, part);
      app.joined.set(name, performance.now());
      performance.mark(`join:${name}`);
      scene.add(part.object);
      part.setTier(settings(tier));
    },
    onFrame: [],
    stills: params.stills,
    stageB: Promise.resolve(),
  };
  appRef = app;

  const paths = flightPaths as FlightPath[];
  const ambients = skyAmbients(manifest);
  const light = createLightUniforms(shadowCascades(strongGpu(gpuHints(pipeline))), pipeline?.liveShadows === true);
  light.install(scene);
  const blank = blankSky();
  const skies = createSkyStore(manifest, blank, {
    mode: 'cards',
    onLoaded: (t) => {
      pipeline?.renderer.initTexture(t);
    },
  });
  // With no GPU nothing shows the skies, so jumps never wait for them (review I5).
  const placeReady = (i: number): Promise<void> => (pipeline ? skies.ready(i) : Promise.resolve());
  // the skies the visit opens under, on their way (in the worker that decodes them) beside the high sheet's texture
  const skiesIn = Promise.all([placeReady(openWhen.a), placeReady(openWhen.b)]).catch(() => undefined);
  // the high cloud sheet over the cards: its weather texture arrives before the sky is built
  const highNoise = pipeline && highSheetScale() > 0 ? await loadVolHigh().catch(() => null) : null;
  const sky = createSky(light, skies, blank, highNoise);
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
    // s67 (owner's recording: the plain past the bank a hard dark wedge under the pale sky): at First light too, and nearer
    .max(smoothstep(700, 3000, toPx.length()).mul(light.dawnRose.max(light.sunrise)))
    .mul(0.92);
  // (s47: the cloud passes' fog and shell are gone, owner: "i don't like the concept of clouds at all")
  scene.fogNode = fog(
    sky.horizonAt(positionWorld.sub(cameraPosition)),
    haze.oneMinus().mul(mist.factor.oneMinus()).mul(far.oneMinus()).oneMinus(),
  );
  app.addPart(sky, 'sky');
  // Task 12 (s32, D58): the clouds, real cumulus cut from photos, standing in the world, lit by our sun; both textures
  // are built empty and filled when their files arrive (no shader rebuild), the cards fading in over a second
  const atlas = cardAtlasTexture();
  const cloudMap = cloudMapTexture();
  const cards = createCloudCards(light, atlas, (d, dark) => sky.colorAt(d, dark), cloudMap);
  app.addPart(cards, 'clouds');
  if (pipeline)
    Promise.all([
      fillCloudMap(atlas, worldUrl('sky/cards.webp')),
      fillCloudMap(cloudMap, worldUrl('sky/clouds.webp')),
      fetchJson<CardMeta>('sky/cards.json', OPTIONAL),
    ]).then(
      ([, , meta]) => cards.ready(meta),
      (e: unknown) => console.warn('cloud cards failed to load', e),
    );
  app.addPart(mist.part, 'mist');
  // Golden's paper lantern, the first near layer (plan M2.5 Task 7), and the glints of its spots: no download, so
  // they join with the first view.
  // Both are compiled before they join, so opening anywhere else they never compile mid-flight (final review M7).
  // no live shadow on this GPU: the lanterns on the sand get a blob shadow instead
  const blob = pipeline?.liveShadows !== true;
  const lantern = createLantern({ blob });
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
  const card = createProjectCard(document.body);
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
    blob,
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
  // (s66: the ones a link's place or hour shows join with the near wave instead, or the screen would wait for them)
  const joinNear = () => compileThenAdd(app, (alone && walk?.lantern) || lantern, 'lantern');
  const lateParts = [
    ['lanterns', duskLanterns],
    ['projectLanterns', projectLanterns],
    ['shallows', shallows],
  ] as const;
  const joinLinked = () =>
    Promise.all(lateParts.filter(([n]) => wantedParts.includes(n)).map(([n, part]) => compileThenAdd(app, part, n)));
  const joinLate = () =>
    Promise.all([
      ...lateParts.filter(([n]) => !wantedParts.includes(n)).map(([n, part]) => compileThenAdd(app, part, n)),
      ...(joined && walk ? [compileThenAdd(app, walk.lantern, 'walkLantern')] : []),
    ]);
  // s65: the window's size kept from its resize event: `innerWidth` read in the frame after a style write forced a
  // style and layout pass (8-28 ms on the phone while the hour moved)
  const view = { w: window.innerWidth, h: window.innerHeight };
  window.addEventListener(
    'resize',
    () => {
      view.w = window.innerWidth;
      view.h = window.innerHeight;
    },
    { passive: true },
  );
  const toScreen = (v: Vector3) => {
    const p = v.clone().project(camera);
    return [((p.x + 1) / 2) * view.w, ((1 - p.y) / 2) * view.h, p.z] as const;
  };
  window.__projectPx = () => projectLanterns.centres().map((c) => toScreen(c).slice(0, 2));
  window.__lanternPx = () => {
    const [x, y] = toScreen(lantern.centre);
    return [x, y];
  };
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
  /** the project lantern a tap has just hit: its card opens on that tap's `click`, below */
  let tappedProject = -1;
  /** A tap or click on the world: the lantern becomes the visitor's; a project lantern opens its card. */
  const pick = (x: number, y: number) => {
    if (lantern.object.visible) {
      const [lx, ly, lz] = toScreen(lantern.centre);
      if (lz < 1 && Math.hypot(lx - x, ly - y) < 60) {
        claimLantern();
        return true;
      }
    }
    const hit = projectAt(x, y);
    if (hit >= 0) {
      tappedProject = hit;
      return true;
    }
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

  // the visitor's hands (app/input.ts): the pointer (it nudges the camera, lights the lantern and stirs the plankton), a
  // finger on the water, a little steer, holding to slow, and the keys that go on, back and pause
  const input = createInput({
    isControl,
    active: () => !(alone && walk) && (!!flight || !!stillsWalk),
    arrowsTaken: () => walk?.awake === true,
    moving: () => flight?.phase === 'moving',
    goOn: () => goOn(),
    back: () => goBack(),
    pause: () => togglePause(),
  });
  const { pointer } = input;
  const ray = new Vector3();

  // Look-around (plan M2.5 Task 6; Amendment 1 §6): drag on the world to turn the head. A mouse drags with the button
  // held; a touch drag turns the head when its first 12 px run more sideways than up or down (the world layer is
  // `touch-action: pan-y`, so the browser keeps vertical drags for scrolling and never scrolls on a sideways one).
  const look = createLook();
  let head = { yaw: 0, pitch: 0 };
  window.__look = () => ({ ...head });
  // s63 (tests/e2e/aspect.spec.ts): the camera's shape, so a test can see a squashed picture
  window.__aspect = () => camera.aspect;
  const worldLayer = document.getElementById('world');
  // `wakes` (s66): pressed while stay had faded the controls: this tap only brings them back (no Go on, no lantern)
  let grab: {
    id: number;
    x: number;
    y: number;
    touch: boolean;
    turning: boolean;
    moved: number;
    wakes: boolean;
  } | null = null;
  window.addEventListener(
    'pointerdown',
    (event) => {
      tappedProject = -1;
      if (
        walk?.awake ||
        !worldLayer?.contains(event.target as Node) ||
        (event.pointerType === 'mouse' && event.button !== 0)
      )
        return;
      const touch = event.pointerType === 'touch';
      // in the capture phase, so it reads the fade before flightUi's own listener lifts it
      const wakes = html.classList.contains('is-staying') && html.classList.contains('is-ui-idle');
      grab = { id: event.pointerId, x: event.clientX, y: event.clientY, touch, turning: !touch, moved: 0, wakes };
    },
    { passive: true, capture: true },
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
      const tap = grab && event.pointerId === grab.id && grab.moved < 6 && !grab.wakes;
      if (tap && !pick(event.clientX, event.clientY)) flightClick();
      if (grab?.wakes && event.pointerId === grab.id) wokeAt = event.timeStamp;
      letGo(event);
    },
    { passive: true },
  );
  window.addEventListener('pointercancel', letGo, { passive: true });
  // The card opens on the tap's last event: opened on its `pointerup`, the rest of the same tap lands on the open dialog
  // and closes it (projectCard.ts). On the world itself, since iOS sends no click to an element that does not listen.
  worldLayer?.addEventListener('click', () => {
    if (tappedProject >= 0) openProject(tappedProject);
    tappedProject = -1;
  });
  // the same tap's click: by then the controls are back under the finger (a tap where Go on had faded), so it is dropped
  let wokeAt = Number.NEGATIVE_INFINITY;
  window.addEventListener(
    'click',
    (event) => {
      if (event.detail === 0 || event.timeStamp - wokeAt > 700) return; // detail 0: a key or a screen reader, not a tap
      wokeAt = Number.NEGATIVE_INFINITY;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true },
  );

  // The four scenes (vision D79/D80; journey/flight.ts, flightPath.ts): the flight rests at each scene until the viewer
  // goes on (Go on, a click, Space, Enter, →), goes back (Back, ←) or pauses a move (Pause, P, Esc). During a move the
  // pointer (a finger, a tilted phone) steers a little; holding a button, a finger or Space slows it (s51, s63).
  let flight: ReturnType<typeof createFlight> | null = null;
  let fadeSeen = 0;
  let soundStarted = false;
  const flightUi = mountFlightUi();
  // with no GPU the ordinary stills walk shows instead
  const walk =
    walkKit && pipeline
      ? walkKit.createWalk(document.querySelector('.flight-ui') as HTMLElement, sound, caps.reducedMotion, joined)
      : null;
  // s49 (owner: "if you tap while it's loading it will automatically take you to the next scene"): nothing moves the
  // flight while the loading screen is up (a tap on it, or a key)
  const loadingUp = () =>
    html.classList.contains('is-ld-live') &&
    !html.classList.contains('is-ld-gone') &&
    !html.classList.contains('is-ld-open');
  // B2 (s54): Go on waits (GO_WAIT_MS at most, the button busy) for the parts the next move and rest show that the far
  // wave has not compiled yet; a fade already waits for its place the same way
  const GO_WAIT_MS = 6000;
  const placeParts = () => [...app.baseNames, ...app.placeNames];
  const goOn = (): void => {
    if (loadingUp() || app.goWaiting) return;
    if (flight && !stillsWalk && flight.phase === 'resting' && flight.rest < flight.rests - 1) {
      const from = REST_STOPS[flight.rest] ?? [];
      const next = REST_STOPS[flight.rest + 1] ?? [];
      const missing = () => missingOnTheWay(placeParts(), app.joined, next, from).length > 0;
      if (missing()) {
        app.goWaiting = true;
        const go = document.querySelector<HTMLElement>('.flight-go');
        go?.setAttribute('aria-busy', 'true');
        const by = performance.now() + GO_WAIT_MS;
        const poll = () => {
          if (missing() && performance.now() < by) {
            window.setTimeout(poll, 100);
            return;
          }
          performance.mark('go:waited');
          go?.removeAttribute('aria-busy');
          app.goWaiting = false;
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
    // the first Go on is a gesture: iOS may ask for the tilt sensor in it (G5)
    input.askTilt();
    // reduced motion: the moves become cross-fades between the rests (vision)
    if (!(caps.reducedMotion ? flight?.crossOn() : flight?.goOn())) return;
    // the first Go on is the visitor's first gesture: the sound comes in with it (once), unless they have turned it off
    if (!soundStarted) {
      soundStarted = true;
      if (!sound.on && !soundRefused()) soundButton.click();
    }
  };
  flightClick = () => {
    if (flight?.phase === 'resting' || stillsWalk) goOn();
  };
  const goBack = () => (loadingUp() ? undefined : stillsWalk ? stillsWalk.back() : flight?.back());
  const togglePause = () => (loadingUp() ? undefined : flight?.togglePause());
  /** No GPU path (s48): the same controls walk one still per rest, cross-fading; captions and end card as in the world. */
  const stillsWalk = html.classList.contains('is-stills') ? walkStills(flightUi, openAt) : null;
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
  flightUi.on({
    goOn,
    back: goBack,
    pause: togglePause,
    again: () => (stillsWalk ? stillsWalk.goOn() : flight?.restart()),
  });
  // the controls' tint follows the light of the hour (owner, s47): the key colour of each hour, blended through rides
  let lastTint = '';
  // s62 (Stage 3 T5; replaces s53's TEMP hook, which moved the place with the hour): `?hour=` (a name, or 0..8 with
  // fractions) opens the rest at that hour. The place stays the rest's (every part it shows is drawn); the light, sky,
  // clouds, aurora and the hour's content are the hour's. Held at the opening rest until the first move or fade (a
  // postcard's link opens there); from then on the place's own hour (the ease home is session 2's dial).
  const HOUR_HELD = openHour;
  let hourLetGo = HOUR_HELD === null;
  // s64 (Stage 3 T7-T8): the hour bar at a rest (overlay/hourUi.ts); not in the stills walk (no world to light)
  const hourUi =
    stillsWalk || (walk && alone) ? null : mountHourUi(document.querySelector('.flight-ui') as HTMLElement);
  /** the hour the bar holds this frame (null: home, the journey's own) */
  let dialHour: number | null = null;
  // the postcard's shutter (s66, T14; overlay/postcard.ts): a few frames drawn at full size, the last one copied
  let shot: { left: number; done: (c: HTMLCanvasElement | null) => void } | null = null;
  if (hourUi && pipeline)
    mountPostcard(document.querySelector('.flight-ui') as HTMLElement, {
      at: () => (restSeen < 0 ? null : { rest: restSeen, hour: Math.round(dialHour ?? OWN_HOUR[restSeen] ?? 0) }),
      shoot: () =>
        new Promise((done) => {
          shot = { left: SHOT_FRAMES, done };
        }),
    });
  let keptSkies = '';
  let restSeen = -1;
  let restSince = 0;
  /** hour `h` can be offered: its sky decoded and every part that shows at it joined (§4.5) */
  const hourReady = (h: number) => {
    const id = STOP_IDS[h];
    return !!id && skies.has(h) && missingAt(app.baseNames, app.joined, id).length === 0;
  };
  const whenFor = (st: FrameState): When =>
    !hourLetGo && HOUR_HELD !== null && st.kind === 'stop'
      ? whenAt(HOUR_HELD)
      : dialHour !== null
        ? whenAt(softHour(dialHour)) // the light lingers near each named hour (owner, D104: `?hc=b` over linear)
        : walk && joined
          ? joinedWhen(st)
          : whenOf(st);
  /** `?walk=ride`: the journey's hour with Sunset held to the walk and the evening after it (walk/join.ts). Not `held`:
   * no hand is on it, so Dusk's lanterns still light one by one as the ride passes them. */
  const joinedWhen = (st: FrameState): When => {
    const own = whenOf(st);
    const h = hourPos(own);
    const rests = app.flightCtl?.rests;
    const [here, falls] = [rests?.[JOIN_REST], rests?.[JOIN_REST + 1]];
    const s = flightFrame?.s;
    if (s === undefined || here === undefined || falls === undefined || s >= falls) return own;
    const to = s > here ? rideOutHour((s - here) / (falls - here)) : rideInHour(h);
    return to === h ? own : { ...whenAt(to), held: false };
  };
  // s65 (phone trace while dragging the hour): `--hour` on <html> restyled the whole page every frame the hour moved
  // (moves too), 4 ms on the phone; it goes only on the two subtrees that read it (the controls, the sound button), and
  // a change under 3 levels a channel waits up to 150 ms (no step shows)
  const tintScopes = [document.querySelector<HTMLElement>('.flight-ui'), document.getElementById('sound')].filter(
    (el): el is HTMLElement => el !== null,
  );
  let tintShown = [-99, -99, -99];
  let tintAt = 0;
  const setHourTint = (w: When, nowMs: number) => {
    const a = HOUR_TINT[w.a] ?? HOUR_TINT[0];
    const b = HOUR_TINT[w.b] ?? a;
    const t = w.tint;
    const rgb = a.map((v, i) => Math.round(v + ((b[i] as number) - v) * t));
    const tint = rgb.join(' ');
    if (tint === lastTint) return;
    const step = Math.max(...rgb.map((v, i) => Math.abs(v - (tintShown[i] as number))));
    if (step < 3 && nowMs - tintAt < 150) return;
    lastTint = tint;
    tintShown = rgb;
    tintAt = nowMs;
    for (const el of tintScopes) el.style.setProperty('--hour', tint);
  };
  /** the hours the ride out of the walk turns through (walk/join.ts), the one shown first */
  const EVENING = [1, 2, 3, 4] as const;
  /** metres the ride is past the walk's rest (`?walk=ride`); before it, less than 0 */
  const walkPast = () =>
    flightFrame && app.flightCtl
      ? flightFrame.s - (app.flightCtl.rests[JOIN_REST] as number)
      : Number.NEGATIVE_INFINITY;
  const frame = (nowMs: number, dtS: number): WorldFrame => {
    if (!flight && app.heightAt) {
      const table = buildTable(flightKeys(), app.heightAt, (at) => uOfAt(track, at), 0.5, lightFlow(track));
      flight = createFlight(table);
      // tools only (shots): hold the flight at s metres; where the rests are
      const w = window as unknown as { __flightHold?: (s: number) => void; __rests?: number[] };
      w.__flightHold = (to) => flight?.holdAt(to);
      w.__rests = table.rests;
      app.flightCtl = {
        rests: table.rests,
        length: table.length,
        holdAt: (to) => flight?.holdAt(to),
        jumpTo: (i) => flight?.jumpTo(i),
      };
      if (openAt > 0) flight.jumpTo(openAt);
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
          const stops = REST_STOPS[to] ?? [];
          const skiesOf: readonly StopId[] = joined && to === JOIN_REST ? ['sunset'] : stops;
          const built = async () => {
            while (flight?.fadeId === id && stops.some((st) => missingAt(placeParts(), app.joined, st).length > 0))
              await new Promise((r) => setTimeout(r, 100));
          };
          void Promise.race([
            Promise.all([built(), ...skiesOf.map((st) => placeReady(STOP_IDS.indexOf(st)))]).catch(() => undefined),
            new Promise((r) => setTimeout(r, 4000)),
          ]).then(() => {
            if (flight?.fadeId === id) flight.release();
          });
        }
      }
      flightFrame = flight.step(dtS, input.steer(nowMs), input.holding, camera.aspect, (nowMs - startedAt) / 1000);
      if (flightFrame.phase === 'resting') input.atRest();
      app.override = flightFrame.u;
      (window as unknown as { __flight?: FlightFrame }).__flight = flightFrame;
      app.flying = flightFrame.phase === 'moving';
      flightUi.show({ ...flightFrame, last: flightFrame.rest === flight.rests - 1 });
    }
    const u = app.override ?? openU;
    const state = frameAt(track, u, caps.reducedMotion);
    if (flightFrame && (flightFrame.phase === 'moving' || flightFrame.phase === 'fading')) hourLetGo = true;
    if (hourUi) {
      // the bar is offered at a calm rest: the camera still, no veil, the line shown (flightUi's CAPTION_DELAY)
      const resting = !!flightFrame && flightFrame.phase === 'resting' && flightFrame.veil === 0 && !loadingUp();
      const restNow = resting && flightFrame ? flightFrame.rest : -1;
      if (restNow !== restSeen) {
        restSeen = restNow;
        restSince = nowMs;
      }
      // a link's hour (`?hour=`, a postcard) is held until the bar opens at it (s66); out of the range it stays held
      const open = !hourLetGo && HOUR_HELD !== null && hourUi.offers(restNow, HOUR_HELD) ? HOUR_HELD : undefined;
      const calm =
        restNow >= 0 &&
        !(walk && joined && restNow === JOIN_REST) &&
        (hourLetGo || open !== undefined) &&
        nowMs - restSince >= CAPTION_DELAY;
      dialHour = hourUi.frame(dtS, calm ? { rest: restNow, open } : null, hourReady);
      if (calm && !hourUi.opening()) hourLetGo = true;
      // the ride out of the walk turns through four hours: their skies come in while the visitor walks
      const evening = walk && joined && flightFrame?.rest === JOIN_REST && flightFrame.phase !== 'fading';
      const keep = evening ? EVENING : hourUi.wanted();
      const key = keep.join(',');
      if (key !== keptSkies) {
        keptSkies = key;
        skies.keep(keep);
      }
    }
    // where (state) and when (the hour shown) are split (s62): with no hour held they are today's pair exactly
    const when = whenFor(state);
    shownWhen = when;
    setHourTint(when, nowMs);
    const timeS = (nowMs - startedAt) / 1000;
    const pose = poseAt(state, paths, camera.aspect, timeS, caps.reducedMotion);
    head = look.update(flightResting() && !caps.reducedMotion && !walk?.awake, dtS);
    pose.yaw += head.yaw;
    pose.pitch += head.pitch;
    if (flightFrame) {
      pose.position = flightFrame.pose.position;
      // at a rest the viewer may look around a little (drag; look.ts), the head settling back when a move starts
      pose.yaw = flightFrame.pose.yaw + head.yaw;
      pose.pitch = flightFrame.pose.pitch + head.pitch;
      pose.fov = flightFrame.pose.fov;
      pose.roll = flightFrame.pose.roll ?? 0;
    }
    if (walk && joined && flight && flightFrame) {
      // the ride in begins the walk again; awake once the ride has settled
      if (flightFrame.phase === 'moving' && flightFrame.rest < JOIN_REST) walk.restart();
      walk.wake(flightFrame.phase === 'resting' && flightFrame.rest === JOIN_REST && !loadingUp());
    }
    const past = walkPast();
    if (joined && past > 0) walk?.leave(pose, past / TO_ROCK_M, camera.aspect);
    else walk?.look(pose, dtS, timeS, camera.aspect, joined ? joinWeight(-past) : 1);
    aimCamera(camera, pose);
    // a cut (a jump, a snap, a new drawing size) throws away the temporal history (Task 8, Review Focus 1, 2)
    if (lastPose && cutBetween(lastPose, pose, tierChanged)) pipeline?.resetHistory();
    tierChanged = false;
    lastPose = { ...pose, position: [...pose.position] };
    if (lantern.object.visible) {
      const [lx, ly] = toScreen(lantern.centre);
      const px = ((pointer[0] + 1) / 2) * view.w;
      const py = ((1 - pointer[1]) / 2) * view.h;
      lantern.setHover(Math.hypot(lx - px, ly - py) < 70);
    }
    // a project lantern lifts under the pointer (plan M5 Task 5), and the cursor says it can be opened (spec §10)
    if (projectLanterns.object.visible && input.pointerSeen && !card.isOpen) {
      const i = projectAt(((pointer[0] + 1) / 2) * view.w, ((1 - pointer[1]) / 2) * view.h);
      projectLanterns.setHover(i);
      if (worldLayer) worldLayer.style.cursor = i >= 0 ? 'pointer' : '';
    } else if (worldLayer?.style.cursor) worldLayer.style.cursor = '';
    // the lanterns' twins are reachable by keyboard while resting at Night
    const twinsOff = !(state.resting && STOP_IDS[state.a] === 'night');
    if (lanternTwins && lanternTwins.hidden !== twinsOff) lanternTwins.hidden = twinsOff;
    const hourOf = blendHours(
      HOURS[STOP_IDS[when.a] ?? 'golden'],
      HOURS[STOP_IDS[when.b] ?? 'golden'],
      when.hourWeight,
    );
    const hour = walk ? walk.light(hourOf) : hourOf;
    const ambA = ambients[when.a] ?? ambients[0];
    const ambB = ambients[when.b] ?? ambients[0];
    if (ambA && ambB) light.apply(lightValues(hour, ambA, ambB, when.skyWeight), camera.position);
    light.baked.uniforms.nearTaps.value = nearTapsFor(app.tier);
    // Sea sparkle answers the pointer and a wading visitor's feet (plan M4 Task 1): stir where they meet the water.
    if (hour.plankton > 0.01) {
      // the pointer's (or a finger's) stroke on the water
      const at = input.touchAt ?? (input.pointerSeen ? pointer : null);
      if (at) {
        const d = ray.set(at[0], at[1], 0.5).unproject(camera).sub(camera.position);
        const hit = waterHit([camera.position.x, camera.position.y, camera.position.z], [d.x, d.y, d.z]);
        if (hit) {
          const far = Math.hypot(hit[0] - camera.position.x, hit[1] - camera.position.z);
          stir(planktonStirs, hit[0], hit[1], timeS, 1, Math.max(STIR_SPACING, far * 0.03));
        }
      }
    }
    // Night's fireflies drift toward where the pointer (or a finger) meets the water (plan M5 Task 4)
    if (fireflyWeight(state, when) > 0.5) {
      const at = input.touchAt ?? (input.pointerSeen ? pointer : null);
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
    last = state;
    return { state, when, hour, pose, timeS, dtS };
  };

  if (pipeline) {
    const active = pipeline;
    active.setScene(scene, camera, light);
    applyTier(tier);
    const seaEarly = earlySea(app, light);
    seaEarly.catch(() => undefined); // its failure is handled where it is awaited (loadBase)
    const nearReady = joinNear();
    // The camera's shape follows the host's, checked every frame. s62 (owner: squashed on every load until a resize,
    // e.g. F11): three r186's TAAUNode calls camera.setViewOffset with the scene target's size on its first frame,
    // while that target is still 1 x 1, and three's setViewOffset also sets camera.aspect (= 1); clearViewOffset never
    // restores it, so the camera stayed square until a ResizeObserver fired. Every frame now puts the aspect back
    // (a compare; the projection is rebuilt and the pipeline resized only on a change). Every still the hidden test
    // browser shot before this fix was drawn square-stretched.
    let fitW = -1;
    let fitH = -1;
    // s65: the host's size is read where layout is already clean (the observer's callback), never in the frame: a read
    // there after a style write forced a style and layout pass each frame
    let hostW = host.clientWidth;
    let hostH = host.clientHeight;
    const fitView = (): void => {
      const w = hostW;
      const h = hostH;
      const aspect = w / Math.max(1, h);
      if (camera.aspect !== aspect) {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      }
      if (w === fitW && h === fitH) return;
      fitW = w;
      fitH = h;
      active.resize(w, h);
    };
    new ResizeObserver(() => {
      hostW = host.clientWidth;
      hostH = host.clientHeight;
      fitView();
    }).observe(host);

    // Stage A: the skies of the place the visit starts at (a link may open on any place), then a hidden warm-up frame,
    // then the fade-in (spec §12, review I2). A failed sky still fades in; the store retries. One that neither arrives nor
    // fails is not waited for past SKY_WAIT_MS: it fades in when it comes.
    performance.mark('boot:stageA');
    await Promise.all([Promise.race([skiesIn, new Promise((r) => setTimeout(r, SKY_WAIT_MS))]), nearReady]);
    performance.mark('boot:skies');
    const first = frame(performance.now(), 1 / 60);
    for (const part of parts) part.update(first);
    await active.warmUp();
    performance.mark('boot:warmup');
    // The first view waits for what the opening stop shows (plan M8 Task 5): the poster stays up while the ground, the
    // sea and that stop's packs join, so a first visit no longer sees the lantern over a bare plane and then the land
    // snap in. Capped, so a slow connection still gets the world; the loading screen's bar shows the progress.
    const wanted = wantedParts;
    void joinLinked();
    const revealBy = performance.now() + REVEAL_WAIT_MS;
    showProgress(0.3);

    /** the sizes drawn now (the tier's, or the rest boost's), for the way back from a postcard */
    let boosted: TierSettings | null = null;
    const sizeTo = (s: TierSettings) => {
      pipeline?.setTier(s, caps.devicePixelRatio);
      for (const part of parts) part.setTier(s);
      pipeline?.resetHistory();
      loop.pacer.rearm();
    };
    const benchHeld = new Set<string>();
    let boostPrevT = 0.5;
    let boostPrevKind: FrameState['kind'] = 'stop';
    // A move runs far past the idle wait with no hand on it, and every frame shows there. Stay is left out on purpose: its
    // camera is still, only the light turns (40 s an hour), and it is the mode left running for long
    const loop = createLoop({ busy: () => app.flying }, (nowMs, dtS) => {
      fitView();
      const f = frame(nowMs, dtS);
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
      // a postcard's frames: full size, the mirror sharp; the boost and the governor wait (they would judge its frames)
      const shooting = shot;
      const sized = boosted ?? settings(tier);
      if (shooting?.left === SHOT_FRAMES)
        sizeTo({ ...sized, scale: postcardScale(hostW, caps.devicePixelRatio), reflect: Math.max(0.5, sized.reflect) });
      const boostTo = shooting
        ? null
        : restBoost.frame({
            resting: f.state.resting && f.state.kind === 'stop',
            arriving,
            stop: arriving && !fwd ? f.state.a : f.state.kind === 'flight' ? f.state.b : f.state.a,
            tier,
            frameMs: dtS * 1000,
            targetMs: loop.pacer.targetIntervalMs,
            nowMs,
            hour: hourUi?.state() ?? 'own',
          });
      if (boostTo !== null) {
        const s = boostSettings(settings(tier), tier, boostTo);
        boosted = boostTo > 0 ? s : null;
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
      if (shooting) {
        const gone = flightFrame?.phase !== 'resting';
        if (--shooting.left <= 0 || gone) {
          // read in the task that drew it: a WebGPU canvas's picture is gone after
          let copy: HTMLCanvasElement | null = null;
          if (!gone) {
            const from = active.renderer.domElement;
            copy = document.createElement('canvas');
            copy.width = from.width;
            copy.height = from.height;
            copy.getContext('2d')?.drawImage(from, 0, 0);
          }
          shot = null;
          sizeTo(sized);
          shooting.done(copy);
        }
      }
      // s63 (tests/e2e/aspect.spec.ts): with a log asked for, each drawn frame's camera shape (TAAU leaves the shape it
      // drew with) beside the host's
      const shapes = (window as unknown as { __aspectLog?: [number, number][] }).__aspectLog;
      if (shapes) shapes.push([camera.aspect, host.clientWidth / Math.max(1, host.clientHeight)]);
      governor.setTargetInterval(loop.pacer.targetIntervalMs);
      // The governor rests while the benchmark drives the camera or the tier is pinned by `?tier=` (review I3).
      // The flight sets `app.override` every frame too: it drives the camera as a visitor's own journey, so the governor
      // runs then (s47: since F1 it never had, and this laptop sat at mid, 26 fps, through the cove).
      const flightDrives = flightFrame !== null && app.override === flightFrame.u;
      const resting = flightDrives ? flightFrame?.phase !== 'moving' : f.state.resting;
      if (
        !shooting &&
        !loop.pacer.resumed &&
        !app.baking &&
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
      for (const fn of app.onFrame) fn(f.state, nowMs, dtS * 1000, f.when);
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
      { here: openStops, before: REST_STOPS[openAt - 1] ?? [], after: REST_STOPS[openAt + 1] ?? [] },
      alone && walk !== null,
      lightAsked,
    )
      .then(() => {
        performance.mark('gov:reset:base');
        governor.reset(app.tier, performance.now());
      })
      .catch((error: unknown) => {
        // no ground or sea: there is no world to show, and no flight without its ground. The stills take its place here,
        // without a new page: the connection that lost the files might not bring one
        console.warn('world base failed to load', error);
        loop.stop();
        mountStillsPage();
      });
    watchReveal({
      joined: app.joined,
      failed: app.failed,
      wanted,
      showProgress,
      loadingScreen,
      pendingBuilds: () => pipeline?.pendingBuilds() ?? 0,
      // s51: the audio device opens behind the screen, not in the first Go on (a 220 ms frame in move 1)
      onWhole: () => sound.prepare(),
      onShown: () => {
        html.classList.add('is-scene-ready');
        if (!loadingScreen) return;
        openGate();
        // the load's stalls say nothing about the device: start judging it now, from the tier the visit began at
        if (params.tier === undefined) {
          if (app.tier < startTier) applyTier(startTier);
          performance.mark('gov:reset:whole');
          governor.reset(app.tier, performance.now());
        }
      },
      revealBy,
    });
  } else {
    void joinNear();
    void joinLinked();
    void joinLate();
  }
  void last;
  // the measuring tools (bench.ts: `window.__census`, `__benchFlight`, …) and the HUD: only for `?hud`, `?gpu` or a dev
  // server, loaded on demand so they stay out of the visitor's bundle (C6)
  if (params.hud || params.gpu || import.meta.env.DEV)
    void import('./bench').then(({ installBench }) => installBench(app));
  if (params.hud) void import('../overlay/hud').then(({ installHud }) => installHud(app));
  // the night cursor (plan M8 Task 8): a glow with a short trail in the night hours, mouse only
  const nightCursor = installNightCursor();
  // (the hour's: s62)
  if (nightCursor) app.onFrame.push((_state, _now, dtMs, when) => nightCursor.update(when, dtMs));
  // Development only: the running app, for checks from the browser console and the headed test browser.
  if (import.meta.env.DEV) (window as unknown as { __app: App }).__app = app;
  return app;
}
