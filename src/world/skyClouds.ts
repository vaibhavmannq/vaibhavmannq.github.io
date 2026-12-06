import type { StopId } from '../journey/types';

/**
 * The sky's clouds (plan Task 12, s32; D52, D57, D58). Every hour's sky is a clear-sky copy of its photo (the painted
 * clouds out, tools/world/clear_sky.py) under clouds of our own: real cumulus cut from daylight photos, standing in the
 * world, lit by our sun or moon through a normal map, drifting with the wind aloft and slowly changing shape
 * (cloudCards.ts). Owner, s32: "cards it is, I don't want no images anymore".
 * `?sky=photo` is the sky before (the photos with their painted clouds), kept as the one A/B.
 * Tried and dropped in s31-s32: the photo's clouds drifting on a ceiling (`drift`, no felt difference), a noise layer
 * on curved shells flat or marched (`deck`, `layers`, `volume`: grey streaks toward the horizon), and the photo's own
 * clouds kept below 10° under the cards (`band`: it felt like the photo).
 */
export type SkyMode = 'cards' | 'photo';

export function skyMode(search: string): SkyMode {
  return new URLSearchParams(search).get('sky') === 'photo' ? 'photo' : 'cards';
}

/**
 * One hour's clouds: `cover` 0..1, the share of the sky's cards out; `opacity` of a full cloud (night clouds thin);
 * `lean` 0..1, how far the cover leans away from Blue hour's glow (s37, Task 19c): the cards' share out is `lean` more
 * away from it and `lean` less toward it (leanShare), so the clouds break toward the arch with no card added.
 */
export interface CloudWeather {
  cover: number;
  opacity: number;
  lean: number;
}

function dawnOld(): boolean {
  return typeof location !== 'undefined' && new URLSearchParams(location.search).get('dcl') === '0';
}

function midnightCards(): boolean {
  return typeof location !== 'undefined' && new URLSearchParams(location.search).get('mcl') === '1';
}

/** s41 tuning (temporary): `?ssv=` Sunset's cover, `?dkv=` Dusk's. */
function tuneCover(name: string, dflt: number): number {
  const v = Number.parseFloat(
    typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get(name) ?? ''),
  );
  return Number.isFinite(v) ? v : dflt;
}
function goldenCover(): number {
  const v = Number.parseFloat(
    typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('gcv') ?? ''),
  );
  return Number.isFinite(v) ? v : 0.28;
}
/**
 * D73 (owner, s44 review): Sunrise's clouds also at Sunset: Sunrise's cover and shading (cloudCards.ts `SR_STYLE`).
 * Tried at every sunlit hour first; only Sunset was better for it (Golden, Blue hour, the cave, First light went flat).
 * `?cst=0` is Sunset's own clouds as before.
 */
export const SR_STYLE = typeof location === 'undefined' || new URLSearchParams(location.search).get('cst') !== '0';
const SR_COVER = 0.4;
const sr = (own: CloudWeather): CloudWeather => (SR_STYLE ? { cover: SR_COVER, opacity: 0.95, lean: 0 } : own);
/**
 * s44 L7 (looks plan, owner kept both): Golden's sun bank is off (cloudCards.ts SUN_BANK_ON), and Blue hour has
 * Sunrise's wider, flatter cards in its own colours (round 2; round 1's blobby crowd and the Sunrise style's white
 * patches both read badly). `?bc=0` Blue hour's clouds before.
 */
export const BH_WIDE = typeof location === 'undefined' || new URLSearchParams(location.search).get('bc') !== '0';

/** s49 tuning (temporary): `?ccv=` every hour's card cover × this */
const CCV = tuneCover('ccv', 1);
/**
 * s49: with the volumetric high sheet over the cards (`?hs=`, volClouds.ts SHEET) the cards thin where the renders'
 * skies are mostly that sheet (Sunset's dappled sky, Blue hour's mackerel sky); their few big masses stay.
 */
const HS_ON = (() => {
  const v = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('hs');
  return v !== '0';
})();
const HS_CARDS: Partial<Record<StopId, number>> = { sunset: 0.6, dusk: 0.8, bluehour: 0.4, sunrise: 0.6 };
const scaleCover = (w: Record<StopId, CloudWeather>): Record<StopId, CloudWeather> => {
  for (const k of Object.keys(w) as StopId[])
    w[k] = { ...w[k], cover: w[k].cover * CCV * (HS_ON ? (HS_CARDS[k] ?? 1) : 1) };
  return w;
};

export const CLOUD_WEATHER: Record<StopId, CloudWeather> = scaleCover({
  // scattered fair-weather cumulus
  // s40 (the Golden render: a clear gold sky with a few lit puffs and one bank across the sun): 0.4 read as a lid; `?gcv=`
  golden: { cover: goldenCover(), opacity: 0.95, lean: 0 },
  sunset: sr({ cover: tuneCover('ssv', 0.5), opacity: 0.9, lean: 0 }),
  dusk: { cover: tuneCover('dkv', 0.36), opacity: 0.92, lean: 0 },
  // s37 (19c): the render's cloud is dense away from the glow and breaks toward the arch
  bluehour: BH_WIDE ? { cover: SR_COVER, opacity: 0.92, lean: 0.14 } : { cover: 0.46, opacity: 0.88, lean: 0.14 },
  // the aurora rules: a few thin moonlit clouds
  night: { cover: 0.08, opacity: 0.55, lean: 0 },
  // s38 (Task 21h): the render's midnight sky is clear; the few cards read as dark smudges over the aurora (`?mcl=1`)
  midnight: { cover: midnightCards() ? 0.06 : 0, opacity: 0.5, lean: 0 },
  // broken to overcast
  // s39: broken (the render's bright gaps over the bank; 0.78 read as one lilac lid through the cave's mouth)
  beforedawn: { cover: dawnOld() ? 0.78 : 0.6, opacity: 0.95, lean: 0 },
  firstlight: { cover: 0.72, opacity: 0.93, lean: 0 },
  sunrise: { cover: 0.4, opacity: 0.95, lean: 0 },
});

/** Pure: two hours' weather mixed, as the light is mixed in a ride (w 0 → a, 1 → b), each channel clamped. */
export function blendWeather(a: CloudWeather, b: CloudWeather, w: number): CloudWeather {
  const t = Math.min(1, Math.max(0, w));
  const c = (v: number) => Math.min(1, Math.max(0, v));
  return {
    cover: c(a.cover + (b.cover - a.cover) * t),
    opacity: c(a.opacity + (b.opacity - a.opacity) * t),
    lean: c(a.lean + (b.lean - a.lean) * t),
  };
}

/** The share of the cards out past which they stack deep and cost without looking denser (First light, s32). */
export const SHARE_CAP = 0.85;

/**
 * Pure: how near a direction is to Blue hour's glow, 0 (78° or more from it, overhead too) to 1 (within ~18°), from the
 * cosine between the direction and the glow's flat aim. The cards' shader and leanShare read the same curve.
 */
export const TOWARD_GLOW = [0.2, 0.95] as const;
export function towardGlow(cosToAim: number): number {
  const t = Math.min(1, Math.max(0, (cosToAim - TOWARD_GLOW[0]) / (TOWARD_GLOW[1] - TOWARD_GLOW[0])));
  return t * t * (3 - 2 * t);
}

/**
 * Pure: one card's share out under a lean (s37, 19c): `lean` more away from the glow, `lean` less toward it, never past
 * SHARE_CAP. With the cover near the cap (Blue hour's is 0.83) it mostly thins the side toward the glow: fewer card
 * pixels there, none added anywhere.
 */
export function leanShare(share: number, lean: number, toward: number): number {
  return Math.min(SHARE_CAP, Math.max(0, share + lean * (1 - 2 * toward)));
}
