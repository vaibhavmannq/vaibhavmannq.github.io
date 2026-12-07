import { lerp, smoothstep } from '../shared/math';
import { SHOTS } from './shots';

/** s50 tuning: where Blue hour's cloud look has gone, leaving it (`?bcn=0` the even fade before). */
const BCN = (() => {
  const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('bcn');
  const v = Number(q);
  return q !== null && q !== '' && Number.isFinite(v) ? v : 0.3;
})();

import {
  type HourPreset,
  type KeyLight,
  type Moon,
  type RGB,
  STOP_IDS,
  type StopId,
  type Vec3,
  type WorldState,
} from './types';

/** coast.py's sun_dir(): toward a light at elevation `el`, azimuth `az` (degrees). */
export function sunDir(el: number, az: number): Vec3 {
  const e = (el * Math.PI) / 180;
  const a = (az * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)];
}

/** The moon's lamp colour in coast.py's build_moon(). */
const MOON_LIGHT: [number, number, number] = [0.72, 0.8, 1.0];

function keyLight(id: StopId): KeyLight {
  const s = SHOTS[id];
  if (s.sun_str > 0) return { dir: sunDir(s.sun_el, s.sun_az), color: s.sun_col, strength: s.sun_str };
  if (s.moon) return { dir: sunDir(s.moon[1], s.moon[0]), color: MOON_LIGHT, strength: s.moon[4] };
  return { dir: sunDir(s.sun_el, s.sun_az), color: s.sun_col, strength: 0 };
}

/**
 * Each hour's shadow floor, sRGB on screen (plan M2.5 Task 4: violet at dusk, teal-blue at night, grey rose at first
 * light; owner-references §14.4 "shadows with something in them", §17 "no darker than about #10123a"). Each sits just
 * above #10123a's luminance; daylight floors stay warm so they never show as haze.
 */
export const SHADOW_FLOOR: Record<StopId, RGB> = {
  golden: [0.12, 0.09, 0.12],
  sunset: [0.13, 0.08, 0.13],
  dusk: [0.11, 0.08, 0.17],
  bluehour: [0.07, 0.09, 0.17],
  night: [0.06, 0.1, 0.15],
  midnight: [0.06, 0.1, 0.15],
  beforedawn: [0.07, 0.1, 0.14],
  firstlight: [0.12, 0.09, 0.1],
  sunrise: [0.12, 0.09, 0.11],
};

/**
 * How strongly the sky's dome lights the land, × the hemisphere light (light.ts HEMI_INTENSITY). 1 at every hour but
 * Dusk (plan M8 Task 7, s22): there the sun has set (strength 0) but the whole dome is still bright, the land's only
 * light; at 1 the headland's near faces and turf fell under the grade's shadow floor and showed as one flat tone
 * (owner-references §14.4 "shadows with something in them"). At 2 the rock and turf keep their form, still darker than
 * the sky they stand against.
 */
export const SKY_FILL: Record<StopId, number> = {
  // s40 (finish plan §3 I: the right view nearly black; the sky's light, not the floor, D59): the bright gold dome lights
  // the shaded beach and grass under the cliff; the silhouettes against the sun keep their dark. `?gfill=1` before.
  // s47 (owner: "reduce the all black"): 3; the headland and its cliff read as rock, not one black mass (`?gfill=1.8`)
  golden: 3,
  sunset: 1,
  // s35b, Task 18c (the Dusk render: the headlands near-black against the glow): 1 and 0.6 tried (`?df=1,0.4`); it
  // darkens toward the blacks the owner rules on (D56, D59), so s22's 2 stays until he judges the shots
  dusk: 2,
  bluehour: 1,
  night: 1,
  midnight: 1,
  beforedawn: 1,
  firstlight: 1,
  // s40 (the Sunrise render: the sun low on the right, the headlands backlit, dark with form): less of the dome's light
  // on the land (light, not the floor: D59's floor is untouched); `?srl=0` the look before
  sunrise: (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('srl')) === '0' ? 1 : 0.35,
};

/**
 * How much mist lies on the water (plan M3 Task 3; reference book §4: radiation fog forms on calm clear nights and
 * "tends to dissipate soon after sunrise", owner `mist` 8). Only First light has it in full; Sunrise keeps a thin rest.
 */
/**
 * The distance fog per hour, × this over coast.py's (M8.5 #5, owner: Dusk's "background looks like a cheap image"): at
 * Dusk the render's arch and stacks are dark silhouettes with reflections; the live fog, the night's heaviest (0.28),
 * paled them into flat ghosts in the horizon's own colour.
 */
// s35b, Task 18c: 0.4 tried (the arch darker); held at 0.5 until the owner judges it (`?df=,0.4`)
export const FOG_TRIM: Partial<Record<StopId, number>> = { dusk: 0.5 };
// s40 (finish plan §3 IX; the Sunrise render: the arch and stacks crisp and dark on a clear far sea): Sunrise's fog at 0.4
if (new URLSearchParams(typeof location === 'undefined' ? '' : location.search).get('srl') !== '0')
  FOG_TRIM.sunrise = 0.4;

/**
 * Long slow ripples on the mirror (s35b, Task 18f; owner: "yes for ripples"; the Dusk render: rings of ripple that
 * break the reflections from the cliff top). Seen from Dusk's 26 m the sea's fine ripples are under a pixel and fade, so
 * the mirror read flat; these are metres long. Dusk only (D48: water is the owner's), through its rides.
 */
export const RIPPLE: Partial<Record<StopId, number>> = { dusk: 1 };

/**
 * The high sky deepened to violet after sunset (s36, Task 18; the Dusk render: bright low sky, deep violet overhead;
 * no glow or rays added: the owner turned the afterglow off). Built for his A/B (`?dv=0` is the sky before); his call.
 * Sunset's violet (sky.ts) needs a sun on the horizon; Dusk's is under it. Dusk only, through its rides.
 */
export const HIGH_SKY: Partial<Record<StopId, number>> = { dusk: 1 };

/**
 * The glow in the arch (s37, Task 19b; the Blue hour render: a white-to-rose glow low at the set sun's azimuth, seen
 * through and around the arch, fading up into violet, its column in the mirror). Sunset's gold lobe needs a sun above
 * the horizon; Blue hour's is 3° under it. Blue hour only, through its rides (sky.ts, `?bglow=0` off).
 */
export const ARCH_GLOW: Partial<Record<StopId, number>> = { bluehour: 1 };

/**
 * Blue hour's clouds by the hour (s37, Task 19c; the Blue hour render: streaked, denser violet cloud to the left and
 * overhead, away from the glow; thinning and lit rose toward it in the arch; stars between them up high). Ours were even
 * grey-lilac cards everywhere. A per-hour weight on the cards' shader (cloudCards.ts, behind its own uniform branch) and
 * the cover's lean away from the glow (skyClouds.ts CloudWeather.lean). Blue hour only, through its rides.
 * `?bcl=strength,away,toward` for the owner's A/B: `?bcl=0` the look before (nothing built); `strength` × all of it
 * (default 1); `away` how much darker the cards away from the glow are (default 0.22; their violet 2.5× that, at most 1);
 * `toward` how far the cards toward the glow turn rose and lift on the side they turn to it (default 0.6).
 */
export const BLUE_CLOUDS: Partial<Record<StopId, number>> = { bluehour: 1 };
export const BLUE_CLOUD_LOOK = (() => {
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('bcl') ?? '');
  const [s, a, t] = q.split(',').map((v) => (v === '' ? Number.NaN : Number(v)));
  const strength = Number.isFinite(s) ? Math.max(0, s as number) : 1.2; // s36 shots `bcl-sheet.jpg`: 1,0.22,0.6 too faint; 1.4,0.32,0.9 the render's left
  const away = Number.isFinite(a) ? Math.min(0.9, Math.max(0, a as number)) : 0.28;
  const toward = Number.isFinite(t) ? Math.max(0, t as number) : 0.75;
  return { strength, away, toward };
})();
if (BLUE_CLOUD_LOOK.strength === 0) BLUE_CLOUDS.bluehour = 0;

/**
 * Before dawn's and First light's clouds by the hour (s39, finish plan §3 VII/VIII; the renders). Before dawn: a dark
 * blue-violet bank low across the horizon (the sea under it reads dark, as in the render), the clouds above it lit with
 * more contrast, bright where they turn to the coming light. First light: the clouds on the sun's side rose, silver-white
 * away from it. Each through its rides; `?dcl=0` the look before (nothing built).
 */
const DAWN_CLOUDS_ON = (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('dcl')) !== '0';
export const DAWN_BANK: Partial<Record<StopId, number>> = DAWN_CLOUDS_ON ? { beforedawn: 1 } : {};
export const DAWN_ROSE: Partial<Record<StopId, number>> = DAWN_CLOUDS_ON ? { firstlight: 1 } : {};
/**
 * Sunrise's own look (s40, finish plan §3 IX; the Sunrise render: pink-peach streaked stratocumulus lit from below, a
 * crisp far sea, the land backlit by a sun low on the right). A per-hour weight on the cards, the sky and the land; Sunrise
 * and its rides. `?srl=0` the look before (nothing built).
 */
export const SUNRISE_ON =
  (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('srl')) !== '0';
export const SUNRISE_LOOK: Partial<Record<StopId, number>> = SUNRISE_ON ? { sunrise: 1 } : {};
/**
 * Sunset's and Dusk's own looks (s41, finish plan §3 II/III; the renders). Sunset: cumulus lit pink to gold on the side
 * turned to the sun, violet-mauve shade darker than the sky. Dusk: the clouds' cores a darker violet than the sky, the
 * side turned to the set sun rimmed rose. Per-hour weights on the cards (and what else is listed at each); `?ssl=0`,
 * `?dkl=0` the looks before (nothing built).
 */
export const SUNSET_ON =
  (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('ssl')) !== '0';
export const SUNSET_LOOK: Partial<Record<StopId, number>> = SUNSET_ON ? { sunset: 1 } : {};
export const DUSK_ON = (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('dkl')) !== '0';
export const DUSK_LOOK: Partial<Record<StopId, number>> = DUSK_ON ? { dusk: 1 } : {};
// s40 tuning (temporary): ?gfill= Golden's sky fill
{
  const v = Number.parseFloat(
    typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('gfill') ?? ''),
  );
  if (Number.isFinite(v)) SKY_FILL.golden = v;
}
// s40 tuning (temporary): ?srt=fogTrim,skyFill,mist for Sunrise
{
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('srt') ?? '');
  const [f, k] = q.split(',').map((v) => (v === '' ? Number.NaN : Number(v)));
  if (Number.isFinite(f)) FOG_TRIM.sunrise = f as number;
  if (Number.isFinite(k)) SKY_FILL.sunrise = k as number;
}
// s35b Task 18 tuning (temporary): ?df=skyFill,fogTrim for Dusk
{
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('df') ?? '');
  const [f, t] = q.split(',').map((v) => (v === '' ? Number.NaN : Number(v)));
  if (Number.isFinite(f)) SKY_FILL.dusk = f as number;
  if (Number.isFinite(t)) FOG_TRIM.dusk = t as number;
}

/**
 * Blue hour's silhouettes (s36, Task 19d; the Blue hour render: arch and stacks near-black against the bright low sky,
 * a faint rose rim of last light on the edges toward the glow; ours read as grey-violet slabs, R228). A per-hour weight
 * on the shared rock material (arch.ts): the rock's albedo darker, less of the distance fog on rock nearer than ~400 m,
 * and the rim. Blue hour only, through its rides; the sky and the water's shader are untouched (D48, D59).
 * Measured on the s36 still: the slabs are sRGB ~(26, 27, 48) and the grade's Blue hour floor alone gives (18, 23, 43),
 * so most of their value is the floor (`?blacks=today`, the owner's choice); the rock's own light and fog are the rest
 * (the fog is only 1.4 % at the arch's 175 m, 5 % at the farthest stack's 350 m, but of a bright horizon).
 * `?bh=dark,rim,floor` for the owner's A/B: `?bh=0` the look before; `dark` 0..1 the albedo and fog trim (default 1);
 * `rim` × the rim (default = dark); `floor` × Blue hour's shadow floor (sRGB; default 1, unchanged: the floor lifts every
 * dark pixel of the frame, the rock's reflection and the darkest water too, not only the rock).
 */
export const SILHOUETTE: Partial<Record<StopId, number>> = { bluehour: 1 };
export const BLUE_SILHOUETTE = (() => {
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('bh') ?? '');
  const [d, r, f] = q.split(',').map((v) => (v === '' ? Number.NaN : Number(v)));
  const dark = Number.isFinite(d) ? Math.min(1, Math.max(0, d as number)) : 1;
  const rim = Number.isFinite(r) ? Math.max(0, r as number) : dark;
  // s36: the floor at 0.4 by default (the arch and stacks near-black as the render; shots `bh-sheet.jpg`): the owner's
  // blacks call (D56/D59), so `?bh=0` is the look before and `?bh=1,1,1` keeps the floor as it was
  // s36, owner (D59 reconfirmed): not the renders' blacks; the floor stays `today` by default (`?bh=1,1,0.4` the darker try)
  const floor = Number.isFinite(f) ? Math.max(0, f as number) : 1;
  return { dark, rim, floor };
})();
if (BLUE_SILHOUETTE.dark === 0 && BLUE_SILHOUETTE.rim === 0) SILHOUETTE.bluehour = 0;
if (BLUE_SILHOUETTE.floor !== 1)
  SHADOW_FLOOR.bluehour = SHADOW_FLOOR.bluehour.map((c) => c * BLUE_SILHOUETTE.floor) as RGB;

/**
 * Night's walls as dark rock (s37, Task 20b; the Night render: dark brown basalt with soft horizontal banding, moss only
 * in a line low at the water, the falls the brightest thing; Abiqua, owner `waterfall` 5). Ours read as a lit green
 * fence (s36 `night-high/now-R.png`: walls sRGB ~(19, 49, 38), the render's (30, 25, 21)): the aurora's green ambient
 * (light.ts AURORA_AMBIENT, 5x green over red) lights every face, the moss spills down the high faces, and every prism
 * shows its own tone. A per-hour weight on the shared rock material (arch.ts): the lit colour of dry rock re-toned to the
 * render's brown at its own brightness x `dark`, banded; moss kept only low at the water and on the tops (the tier line,
 * the rim); the prisms' tones and joints faded with distance. Night only, through its rides.
 * `?nw=strength,dark,band,moss` for the owner's A/B: `?nw=0` the look before (nothing built); `strength` 0..1 (default
 * 1); `dark` the dry rock's brightness against today's (default 0.8); `band` the bands' depth (default 0.25); `moss` x
 * the aurora's olive light on the moss line at the water (default 1).
 */
export const NIGHT_WALLS: Partial<Record<StopId, number>> = { night: 1 };
export const NIGHT_WALL_LOOK = (() => {
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('nw') ?? '');
  const [s, d, b, m] = q.split(',').map((v) => (v === '' ? Number.NaN : Number(v)));
  // s36 brutal review: brown made the prism walls read as a wooden picket fence: off by default, `?nw=1`
  const strength = Number.isFinite(s) ? Math.min(1, Math.max(0, s as number)) : 0;
  const dark = Number.isFinite(d) ? Math.max(0, d as number) : 0.7; // s36 shots `s36/nw`: 0.8,0.25 read as a fence of planks; 0.7,0.35 nearer the render
  const band = Number.isFinite(b) ? Math.min(0.9, Math.max(0, b as number)) : 0.35;
  const moss = Number.isFinite(m) ? Math.max(0, m as number) : 1;
  return { strength, dark, band, moss };
})();
NIGHT_WALLS.night = NIGHT_WALL_LOOK.strength;

/**
 * Night's blacks (s37, Task 20c; the owner's call, D56/D59, as Blue hour's `?bh=` floor at 0.4): the render is 45 %
 * near-black (the right wall and the near shore black); ours ~20 %, and the right wall (s36 `now-R`, sRGB ~(16, 32, 40))
 * is the hour's floor itself, (15, 25, 38). `?nb=` the share of Night's floor taken away (sRGB): `?nb=0` the look
 * before, `?nb=0.6` Blue hour's 0.4, `?nb=1` none; default 0.5 (the floor alone (8, 13, 19)). The floor only lifts
 * pixels under 4x its own luminance, so the falls, lanterns, corona and its mirror keep their colour; only Night, through
 * its rides (Midnight keeps its own).
 */
export const NIGHT_BLACKS = (() => {
  const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('nb');
  const v = q === null || q === '' ? Number.NaN : Number(q);
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0; // s36, owner (D59 reconfirmed): `today` by default; `?nb=0.6` the darker try
})();
if (NIGHT_BLACKS !== 0) SHADOW_FLOOR.night = SHADOW_FLOOR.night.map((c) => c * (1 - NIGHT_BLACKS)) as RGB;

/**
 * First light's mist (s39; the First light render: a thin blue-grey haze at the headland's foot, its reflection dark and
 * crisp; at 1 the band glowed white and paled the mirror): 0.3. `?fm=1` the mist before (the owner's call: the s22 bolder
 * mist came from his mist photos). Sunrise keeps the same share of it as before (0.35 of First light's).
 */
const FIRST_MIST = (() => {
  const v = Number.parseFloat(
    typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('fm') ?? ''),
  );
  return Number.isFinite(v) ? v : 0.3;
})();
export const MIST: Record<StopId, number> = {
  golden: 0,
  sunset: 0,
  dusk: 0,
  bluehour: 0,
  night: 0,
  midnight: 0,
  beforedawn: 0,
  firstlight: FIRST_MIST,
  sunrise: 0.35 * FIRST_MIST,
};

/**
 * How much sea sparkle the water holds (plan M4 Task 1; reference book §6: cells flash only at night, by a body clock;
 * research/m4-blue-hour-references.md). Blue hour's flats have it. Night's lagoon is fresh water under the falls, and
 * from Midnight on the camera is inland or high: none.
 */
export const PLANKTON: Record<StopId, number> = {
  golden: 0,
  sunset: 0,
  dusk: 0,
  bluehour: 1,
  night: 0,
  midnight: 0,
  beforedawn: 0,
  firstlight: 0,
  sunrise: 0,
};

function preset(id: StopId): HourPreset {
  const s = SHOTS[id];
  // one moon: the world state's moonEl is its height (the lamp's own height in s.moon still aims the key light)
  const moon: Moon | null = s.moon
    ? { az: s.moon[0], el: s.world.moonEl ?? s.moon[1], sizeDeg: s.moon[2], strength: s.moon[3] }
    : null;
  return {
    id,
    key: keyLight(id),
    exposure: s.expo,
    fogColor: s.fog,
    fogAmount: s.fog_amt * (FOG_TRIM[id] ?? 1),
    skyTint: s.sky_tint,
    skyGain: s.hdri_gain,
    stars: s.stars,
    moon,
    swell: s.swell,
    world: s.world,
    aurora: s.aurora ? 1 : 0,
    cloud: s.cloudsea ? 1 : 0,
    shadowFloor: SHADOW_FLOOR[id],
    skyFill: SKY_FILL[id],
    mist: MIST[id],
    plankton: PLANKTON[id],
    road: 1,
    grade: id === 'golden' ? 1 : 0,
    ripple: RIPPLE[id] ?? 0,
    highSky: HIGH_SKY[id] ?? 0,
    silhouette: SILHOUETTE[id] ?? 0,
    archGlow: ARCH_GLOW[id] ?? 0,
    blueClouds: BLUE_CLOUDS[id] ?? 0,
    dawnBank: DAWN_BANK[id] ?? 0,
    dawnRose: DAWN_ROSE[id] ?? 0,
    sunrise: SUNRISE_LOOK[id] ?? 0,
    sunsetLook: SUNSET_LOOK[id] ?? 0,
    duskLook: DUSK_LOOK[id] ?? 0,
    nightWalls: NIGHT_WALLS[id] ?? 0,
  };
}

export const HOURS = Object.fromEntries(STOP_IDS.map((id) => [id, preset(id)])) as Record<StopId, HourPreset>;

const mix3 = <T extends number[]>(a: T, b: T, w: number): T => a.map((v, i) => lerp(v, b[i] as number, w)) as T;

/** Spherical blend of two unit vectors; stays unit length. */
function slerp(a: Vec3, b: Vec3, w: number): Vec3 {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const angle = Math.acos(dot);
  if (angle < 1e-6) return a;
  if (Math.PI - angle < 1e-6) {
    // Opposite directions: pass over the zenith.
    const up: Vec3 = [0, 0, 1];
    return w < 0.5 ? slerp(a, up, w * 2) : slerp(up, b, w * 2 - 1);
  }
  const s = Math.sin(angle);
  const ka = Math.sin((1 - w) * angle) / s;
  const kb = Math.sin(w * angle) / s;
  const v: Vec3 = [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
  const n = Math.hypot(...v);
  return [v[0] / n, v[1] / n, v[2] / n];
}

function blendMoon(a: Moon | null, b: Moon | null, w: number): Moon | null {
  if (!a && !b) return null;
  if (a && b)
    return {
      az: lerp(a.az, b.az, w),
      el: lerp(a.el, b.el, w),
      sizeDeg: lerp(a.sizeDeg, b.sizeDeg, w),
      strength: lerp(a.strength, b.strength, w),
    };
  // A moon only one side has comes in as the sky darkens and goes out before it lightens (M8.5 #3b): with the light
  // turning through the whole flight, a moon that rose with it lit up a Blue hour sky, and its reflection a white blob.
  const only = (a ?? b) as Moon;
  const shown = b ? smoothstep(0.3, 0.8, w) : 1 - smoothstep(0.2, 0.7, w);
  return { ...only, strength: only.strength * shown };
}

/** Angles in degrees, blended the short way round (350 to 10 passes through 0, not 180). */
const lerpAngle = (a: number, b: number, w: number): number => {
  const d = ((((b - a) % 360) + 540) % 360) - 180;
  return (((a + d * w) % 360) + 360) % 360;
};

function blendWorld(a: WorldState, b: WorldState, w: number): WorldState {
  return {
    sunEl: lerp(a.sunEl, b.sunEl, w),
    moonEl:
      a.moonEl === null && b.moonEl === null
        ? null
        : lerp(a.moonEl ?? (b.moonEl as number), b.moonEl ?? (a.moonEl as number), w),
    moonPhase: lerp(a.moonPhase, b.moonPhase, w),
    windAz: lerpAngle(a.windAz, b.windAz, w),
    beaufort: lerp(a.beaufort, b.beaufort, w),
  };
}

/** Beaufort force 0..4 to a speed, metres per second (the brief's midpoints; 4 = 20-28 km/h, reference book §2). */
const BEAUFORT_MS = [0.2, 0.8, 2.5, 4.4, 6.7];

/**
 * Where the air moves, metres per second in coast axes [x east, y north]: the opposite of where the wind comes from.
 * Everything that moves reads this one vector (reference book §2: "things moving in different directions give it away").
 */
export function windVector(world: Pick<WorldState, 'windAz' | 'beaufort'>): [number, number] {
  const f = Math.min(Math.max(world.beaufort, 0), BEAUFORT_MS.length - 1);
  const i = Math.min(Math.floor(f), BEAUFORT_MS.length - 2);
  const speed = lerp(BEAUFORT_MS[i] as number, BEAUFORT_MS[i + 1] as number, f - i);
  const az = (world.windAz * Math.PI) / 180;
  return [-Math.sin(az) * speed, -Math.cos(az) * speed];
}

/** Two key lights further apart than this are two different lights, not one light moving (cos 25°). */
const SAME_LIGHT_COS = Math.cos((25 * Math.PI) / 180);

/** While the light hands over, the road shows only while the key is this close to a real light. */
const ROAD_NEAR_RAD = (10 * Math.PI) / 180;

/**
 * The road while the light hands over (M8.5 #3b): the same light moving keeps its road; a hand-over (sun to moon, or a
 * moon to a far sun) shows it only while the swinging key is within 10° of either real light.
 */
function roadBetween(a: HourPreset, b: HourPreset, w: number): number {
  const [x, y] = [a.key.dir, b.key.dir];
  const cos = (x[0] * y[0] + x[1] * y[1] + x[2] * y[2]) / (Math.hypot(...x) * Math.hypot(...y));
  if (cos >= SAME_LIGHT_COS) return lerp(a.road, b.road, w);
  const span = ROAD_NEAR_RAD / Math.acos(Math.max(-1, cos)); // the share of the swing that is 10°
  return a.road * (1 - smoothstep(0, span, w)) + b.road * smoothstep(1 - span, 1, w);
}

/** The light between two hours, `w` = 0 (all of a) to 1 (all of b). */
export function blendHours(a: HourPreset, b: HourPreset, w: number): HourPreset {
  if (w <= 0) return a;
  if (w >= 1) return b;
  return {
    id: w < 0.5 ? a.id : b.id,
    key: {
      dir: slerp(a.key.dir, b.key.dir, w),
      color: mix3(a.key.color, b.key.color, w),
      strength: lerp(a.key.strength, b.key.strength, w),
    },
    exposure: lerp(a.exposure, b.exposure, w),
    fogColor: mix3(a.fogColor, b.fogColor, w),
    fogAmount: lerp(a.fogAmount, b.fogAmount, w),
    skyTint: mix3(a.skyTint, b.skyTint, w),
    skyGain: lerp(a.skyGain, b.skyGain, w),
    stars: lerp(a.stars, b.stars, w),
    moon: blendMoon(a.moon, b.moon, w),
    swell: lerp(a.swell, b.swell, w),
    world: blendWorld(a.world, b.world, w),
    aurora: lerp(a.aurora, b.aurora, w),
    cloud: lerp(a.cloud, b.cloud, w),
    shadowFloor: mix3(a.shadowFloor, b.shadowFloor, w),
    skyFill: lerp(a.skyFill, b.skyFill, w),
    mist: lerp(a.mist, b.mist, w),
    plankton: lerp(a.plankton, b.plankton, w),
    road: roadBetween(a, b, w),
    grade: lerp(a.grade, b.grade, w),
    ripple: lerp(a.ripple, b.ripple, w),
    highSky: lerp(a.highSky, b.highSky, w),
    silhouette: lerp(a.silhouette, b.silhouette, w),
    archGlow: lerp(a.archGlow, b.archGlow, w),
    // s50 (move 3: Blue hour's violet cards on a night-dark sky, flat purple stickers through frames 3-7): leaving Blue
    // hour, its cloud look goes with the blue (the sky is night-dark by w ~0.08), not evenly over the ride
    blueClouds:
      b.blueClouds < a.blueClouds && BCN > 0
        ? b.blueClouds + (a.blueClouds - b.blueClouds) * (1 - smoothstep(0.02, BCN, w))
        : lerp(a.blueClouds, b.blueClouds, w),
    dawnBank: lerp(a.dawnBank, b.dawnBank, w),
    dawnRose: lerp(a.dawnRose, b.dawnRose, w),
    sunrise: lerp(a.sunrise, b.sunrise, w),
    sunsetLook: lerp(a.sunsetLook, b.sunsetLook, w),
    duskLook: lerp(a.duskLook, b.duskLook, w),
    nightWalls: lerp(a.nightWalls, b.nightWalls, w),
  };
}
