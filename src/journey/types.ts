/** Coast coordinates: x east, y out to sea (north), z up, metres (coast.py). three.js uses (x, z, -y). */
export type Vec3 = [number, number, number];
export type RGB = [number, number, number];

export type StopId =
  | 'golden'
  | 'sunset'
  | 'dusk'
  | 'bluehour'
  | 'night'
  | 'midnight'
  | 'beforedawn'
  | 'firstlight'
  | 'sunrise';

/** The nine stops in journey order (spec §2). */
export const STOP_IDS: readonly StopId[] = [
  'golden',
  'sunset',
  'dusk',
  'bluehour',
  'night',
  'midnight',
  'beforedawn',
  'firstlight',
  'sunrise',
];

export const toThree = (v: Vec3): Vec3 => [v[0], v[2], -v[1]];

/** Where a camera looks: yaw 0 = out to sea (+y), positive turns east; pitch positive = up; lens in mm (36 mm film). */
export interface Framing {
  yaw: number;
  pitch: number;
  lens: number;
}

export interface Stop {
  id: StopId;
  numeral: string;
  /** Where the camera stands on arrival when the stop walks (plan M7 Task 2); it walks from here to `cam`. */
  walkFrom?: Vec3;
  hour: string;
  place: string;
  /** Coast x, y and the absolute eye height (ground + eye). */
  cam: Vec3;
  landscape: Framing;
  /** Degrees added to the landscape yaw on a portrait screen, toward the stop's subject (plan M8 Task 4). */
  portraitYaw: number;
}

/** The light that casts shadows: the sun, or the moon at night. `dir` points toward the light (coast, unit). */
export interface KeyLight {
  dir: Vec3;
  color: RGB;
  strength: number;
}

export interface Moon {
  az: number;
  el: number;
  sizeDeg: number;
  strength: number;
}

/**
 * One world state per place (M2.5): the sun and moon where they really sit, and the one wind everything that moves
 * reads (reference book §1 the clock of the night, §2 wind). Degrees; moon phase 0 new .. 0.5 full .. 1 new.
 */
export interface WorldState {
  sunEl: number;
  /** null when the hour has no moon up */
  moonEl: number | null;
  moonPhase: number;
  /** Where the wind blows FROM, degrees: 0 north, 90 east (the sea side of the stop). */
  windAz: number;
  /** Beaufort force, 0 calm .. 4 moderate; fractions while the light blends between two hours. */
  beaufort: number;
}

export interface HourPreset {
  id: StopId;
  key: KeyLight;
  exposure: number;
  fogColor: RGB;
  fogAmount: number;
  skyTint: RGB;
  skyGain: number;
  stars: number;
  moon: Moon | null;
  swell: number;
  world: WorldState;
  /** 0..1: how much of an aurora this hour has (Night, Deep midnight). */
  aurora: number;
  /** 0..1: how much of the sea of cloud lies in the midnight valley. */
  cloud: number;
  /** The darkest a shadow may show, sRGB on screen after the grade (owner-references §17: never black, tinted). */
  shadowFloor: RGB;
  /** × the hemisphere light: how strongly the sky's dome lights the land (hours.ts SKY_FILL). */
  skyFill: number;
  /** 0..1: First light's mist, a flat band on the water (plan M3 Task 3); 0 at every other hour but Sunrise. */
  mist: number;
  /** 0..1: how much sea sparkle the water holds (plan M4 Task 1): Blue hour only; never in daylight (book §6). */
  plankton: number;
  /**
   * 0..1: how much of the sun's or moon's road the sea shows. 1 at every hour; between two hours lit from different
   * directions it dips while the key light swings through directions where no light is (M8.5 #3b).
   */
  road: number;
  /** 0..1: Golden's own grade (s35, Task 17d; the Golden render): deeper darks, gold against violet. 1 at Golden only. */
  grade: number;
  /** 0..1: long slow ripples that break the mirror from a height (s35b, Task 18f; the Dusk render). Dusk only (hours.ts RIPPLE). */
  ripple: number;
  /** 0..1: the high sky deepened to violet with the sun under the horizon (s36, Task 18; the Dusk render). Dusk only (hours.ts HIGH_SKY). */
  highSky: number;
  /** 0..1: Blue hour's rock as near-black silhouettes with a rim of last light (s36, Task 19d). Blue hour only (hours.ts SILHOUETTE). */
  silhouette: number;
  /** 0..1: the white-to-rose glow low at the set sun's azimuth (s37, Task 19b; the Blue hour render). Blue hour only (hours.ts ARCH_GLOW). */
  archGlow: number;
  /** 0..1: Blue hour's clouds by the hour: violet away from the glow, rose toward it (s37, Task 19c). Blue hour only (hours.ts BLUE_CLOUDS). */
  blueClouds: number;
  /** 0..1: Before dawn's clouds: a dark violet bank low, the high clouds lit with more contrast (s39). hours.ts DAWN_BANK. */
  dawnBank: number;
  /** 0..1: First light's clouds: rose toward the sun's side, silver away (s39). hours.ts DAWN_ROSE. */
  dawnRose: number;
  /** 0..1: Sunrise's own look: warm streaked clouds, crisp far sea, backlit land (s40). hours.ts SUNRISE_LOOK. */
  sunrise: number;
  /** 0..1: Sunset's own look: clouds lit pink-gold toward the sun, violet shade (s41). hours.ts SUNSET_LOOK. */
  sunsetLook: number;
  /** 0..1: Dusk's own look: dark violet clouds rimmed rose toward the set sun (s41). hours.ts DUSK_LOOK. */
  duskLook: number;
  /** 0..1: Night's walls as dark brown banded rock, moss low at the water (s37, Task 20b). Night only (hours.ts NIGHT_WALLS). */
  nightWalls: number;
}
