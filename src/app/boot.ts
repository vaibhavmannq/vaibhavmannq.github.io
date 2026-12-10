import { cameraPosition, densityFogFactor, dot, fog, normalize, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { PerspectiveCamera, Scene, Vector3 } from 'three/webgpu';
import { loadManifest } from '../assets/loader';
import type { Manifest } from '../assets/manifest';
import { blankSky, createSkyStore, skyAmbients } from '../assets/skies';
import { projects } from '../content/projects';
import { type Pose, poseAt } from '../journey/camera';
import { buildTable, createFlight, type FlightFrame } from '../journey/flight';
import { flightKeys, lightFlow, uOfAt } from '../journey/flightPath';
import flightPaths from '../journey/flightPaths.json';
// s43b: the rides before IV → V, V → VI and VI → VII flew low (`?fp=old`, the owner's A/B)
import type { FlightPath } from '../journey/flights';
import { blendHours, HOURS } from '../journey/hours';
import { createLook, dragEnded, touchIntent } from '../journey/look';
import { REST_STILLS, REST_STOPS } from '../journey/scenes';
import { STOPS } from '../journey/stops';
import { loadThread, saveThread } from '../journey/thread';
import { buildTrack, type FrameState, frameAt, stopCentre, type Track } from '../journey/timeline';
import { STOP_IDS, type StopId, toThree, type Vec3 } from '../journey/types';
import { parseHour, type When, whenAt, whenOf } from '../journey/when';
import { WIND_DEFAULTS } from '../journey/wind';
import { installLoadingScreen, type LoadingScreen, loadingOn } from '../loading/screen';
import { mountFlightUi } from '../overlay/flightUi';
import { targetFromLocation } from '../overlay/links';
import { installNightCursor } from '../overlay/nightCursor';
import { createProjectCard } from '../overlay/projectCard';
import { DEFAULT_GOVERNOR, Governor } from '../quality/governor';
import { gpuHints, strongGpu } from '../quality/gpu';
import { ARRIVE_FROM, boostSettings, RestBoost } from '../quality/restBoost';
import { bootTier, TIERS, type Tier, type TierSettings } from '../quality/tiers';
import { aaFor, aaModesFor, cutBetween } from '../render/aa';
import { createPipeline, type Pipeline } from '../render/pipeline';
import { primeLibraryFunctions } from '../render/prime';
import { WORLD } from '../shared/base';
import { createSound } from '../sound/engine';
import { mountSoundToggle } from '../sound/toggle';
import { nearTapsFor } from '../world/baked';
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
import type { WorldFrame, WorldPart } from '../world/part';
import { missingOnTheWay, openingParts } from '../world/partOrder';
import { planktonStirs } from '../world/plankton';
import { createProjectLanterns } from '../world/projectLanterns';
import { createSky } from '../world/sky';
import { STIR_N, STIR_SPACING, stir, waterHit } from '../world/stir';
import { highSheetScale, loadVolHigh } from '../world/volClouds';
import { updateField, WIND_ON, wakeWater } from '../world/windField';
import { detectCapabilities } from './capabilities';
import { createLoop } from './loop';
import { readParams } from './params';
import { watchReveal } from './reveal';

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
  /** The base's parts by name, once loadBase has built them (Go on waits for the next rest's). */
  baseNames: Set<string>;
  addPart(part: WorldPart, name: string): void;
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
  if (!location.hash) history.replaceState(null, '', `${location.pathname}${location.search}#golden`);
  const caps = detectCapabilities();
  const params = readParams(location.search);
  // the rest boost (Task 14b): on since the owner chose it on his phone (s31, D57); `?boost=off` turns it off (`?rest=`
  // is the rest a flight opens at)
  const restBoost = new RestBoost(new URLSearchParams(location.search).get('boost') !== 'off');
  const track = buildTrack(STOPS);
  // Before the flight exists (behind the loading screen) the world stands at the place a link names, else Golden
  const opened = targetFromLocation(location.hash);
  const openU = stopCentre(track, opened >= 0 ? opened : 0);
  let appRef: App | null = null;
  // Sound (plan M8 Task 9): silent until the visitor presses the toggle; it follows the places with or without a GPU.
  const sound = createSound();
  mountSoundToggle(document.getElementById('stage') as HTMLElement, sound);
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
  if (!params.nogl) {
    try {
      pipeline = await createPipeline(host, params.webgl, params.gpu, { up: params.up, sharp: params.sharp }, aaModes);
      performance.mark('boot:pipeline');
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
    baseNames: new Set(),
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
  // the high cloud sheet over the cards: its weather texture (1 MB) arrives before the sky is built
  const highNoise = highSheetScale() > 0 ? await loadVolHigh(`${WORLD}clouds/`).catch(() => null) : null;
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
  Promise.all([
    fillCloudMap(atlas, `${WORLD}sky/cards.png`),
    fillCloudMap(cloudMap, `${WORLD}sky/clouds.png`),
    fetch(`${WORLD}sky/cards.json`).then((r) => r.json() as Promise<CardMeta>),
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
  const joinNear = () => compileThenAdd(app, lantern, 'lantern');
  const joinLate = () =>
    Promise.all([
      compileThenAdd(app, duskLanterns, 'lanterns'),
      compileThenAdd(app, projectLanterns, 'projectLanterns'),
      compileThenAdd(app, shallows, 'shallows'),
    ]);
  const toScreen = (v: Vector3) => {
    const p = v.clone().project(camera);
    return [((p.x + 1) / 2) * window.innerWidth, ((1 - p.y) / 2) * window.innerHeight, p.z] as const;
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
      openProject(hit);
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

  // the pointer (a mouse or pen): it steers the wind, lights the lantern and stirs the plankton
  const pointer: [number, number] = [0, 0];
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
  // s62 (Stage 3 T5; replaces s53's TEMP hook, which moved the place with the hour): `?hour=` (a name, or 0..8 with
  // fractions) opens the rest at that hour. The place stays the rest's (every part it shows is drawn); the light, sky,
  // clouds, aurora and the hour's content are the hour's. Held at the opening rest until the first move or fade (a
  // postcard's link opens there); from then on the place's own hour (the ease home is session 2's dial).
  const HOUR_HELD = parseHour(new URLSearchParams(location.search).get('hour'));
  let hourLetGo = HOUR_HELD === null;
  const whenFor = (st: FrameState): When =>
    hourLetGo || HOUR_HELD === null || st.kind !== 'stop' ? whenOf(st) : whenAt(HOUR_HELD);
  const setHourTint = (w: When) => {
    const a = HOUR_TINT[w.a] ?? HOUR_TINT[0];
    const b = HOUR_TINT[w.b] ?? a;
    const t = w.tint;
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
      app.flightCtl = {
        rests: table.rests,
        length: table.length,
        holdAt: (to) => flight?.holdAt(to),
        jumpTo: (i) => flight?.jumpTo(i),
      };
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
            Promise.all(stops.map((i) => placeReady(i))).catch(() => undefined),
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
    const u = app.override ?? openU;
    const state = frameAt(track, u, caps.reducedMotion);
    if (flightFrame && (flightFrame.phase === 'moving' || flightFrame.phase === 'fading')) hourLetGo = true;
    // where (state) and when (the hour shown) are split (s62): with no hour held they are today's pair exactly
    const when = whenFor(state);
    shownWhen = when;
    setHourTint(when);
    const timeS = (nowMs - startedAt) / 1000;
    const pose = poseAt(state, paths, camera.aspect, timeS, caps.reducedMotion);
    head = look.update(flightResting() && !caps.reducedMotion, dtS);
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
    const hour = blendHours(HOURS[STOP_IDS[when.a] ?? 'golden'], HOURS[STOP_IDS[when.b] ?? 'golden'], when.hourWeight);
    const ambA = ambients[when.a] ?? ambients[0];
    const ambB = ambients[when.b] ?? ambients[0];
    if (ambA && ambB) light.apply(lightValues(hour, ambA, ambB, when.skyWeight), camera.position);
    light.baked.uniforms.nearTaps.value = nearTapsFor(app.tier);
    // the wind's wake on night water (`?wind`): no foam where the plankton lights; the pointer that steers stirs it
    // (owner, s55: the plankton answers the pointer, not the wind's wake)
    const windHere =
      WIND_ON && flightFrame !== null && flightFrame.phase === 'moving' && windMoves.includes(flightFrame.rest);
    if (WIND_ON) wakeWater.value = 1 - Math.min(1, hour.plankton / 0.25);
    // Sea sparkle answers the pointer and a wading visitor's feet (plan M4 Task 1): stir where they meet the water.
    if (hour.plankton > 0.01) {
      // the pointer's (or a finger's) stroke on the water
      const at = touchAt ?? (pointerSeen ? pointer : null);
      if (at) {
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
    if (fireflyWeight(state, when) > 0.5) {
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
    last = state;
    return { state, when, hour, pose, timeS, dtS };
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
    const start = frameAt(track, openU, caps.reducedMotion);
    performance.mark('boot:stageA');
    const startWhen = whenFor(start);
    await Promise.all([skies.ready(startWhen.a), skies.ready(startWhen.b), nearReady]).catch(() => undefined);
    performance.mark('boot:skies');
    const first = frame(performance.now(), 1 / 60);
    for (const part of parts) part.update(first);
    await active.warmUp();
    performance.mark('boot:warmup');
    // The first view waits for what the opening stop shows (plan M8 Task 5): the poster stays up while the ground, the
    // sea and that stop's packs join, so a first visit no longer sees the lantern over a bare plane and then the land
    // snap in. Capped, so a slow connection still gets the world; the loading screen's bar shows the progress.
    const wanted = openingParts(STOP_IDS[start.a] ?? 'golden');
    const revealBy = performance.now() + REVEAL_WAIT_MS;
    showProgress(0.3);

    const benchHeld = new Set<string>();
    let boostPrevT = 0.5;
    let boostPrevKind: FrameState['kind'] = 'stop';
    const loop = createLoop((nowMs, dtS) => {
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
    )
      .then(() => {
        performance.mark('gov:reset:base');
        governor.reset(app.tier, performance.now());
      })
      .catch((error: unknown) => console.warn('world base failed to load', error));
    watchReveal({
      joined: app.joined,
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
