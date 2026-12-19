/**
 * What each rest says (vision D79/D80: "one line per scene fades in at rest: its name and the skill it shows, said
 * directly"). Rest 0 is the opening (the name of the piece); rests 1–4 are the four scenes. `stops`: the places whose
 * parts and sky a rest shows (a fade to it waits for them).
 */
import type { StopId } from './types';

export interface RestCaption {
  name: string;
  line: string;
}

export const COAST_LINE = 'One coast, from golden hour to sunrise, drawn live in your browser.';

export const REST_CAPTIONS: readonly RestCaption[] = [
  { name: 'Coast', line: COAST_LINE },
  { name: 'The cove', line: 'Real-time light on water: the sky mirrored, sun glitter, grass in the wind.' },
  { name: 'The arch', line: 'Composition and scale: one shape placed against the last light.' },
  { name: 'The falls', line: 'Effects: a two-tier waterfall, aurora and lanterns, all running live.' },
  { name: 'The inlet', line: 'A time-of-day system: the same coast, lit through a whole night.' },
];

/** the end card, after the last scene's line */
export const END_CARD = {
  name: 'Coast',
  line: 'Built by Vaibhav Mann with three.js and WebGPU.',
  link: 'See more of my work',
  href: 'https://vaibhavmannq.github.io/',
  /** s53 (repair plan A4): the case study, on the source's own branch */
  made: 'How it was made',
  madeHref: 'https://github.com/vaibhavmannq/vaibhavmannq.github.io/blob/world/docs/case-study.md',
  /** the second version: the same coast as four colour-cycling pixel paintings (its own repo, coast-256) */
  pixel: 'See it in 256 colours',
  pixelHref: 'https://vaibhavmannq.github.io/coast-256/',
} as const;

/** the places each rest shows: R4 is First light's place in Sunrise's light */
export const REST_STOPS: readonly (readonly StopId[])[] = [
  ['golden'],
  ['sunset'],
  ['bluehour'],
  ['night'],
  ['firstlight', 'sunrise'],
];

/** the stills a device with no GPU path walks through (one per rest, `public/world/stills/rest-N.webp`) */
export const REST_STILLS = REST_CAPTIONS.length;

/**
 * s64 (Stage 3 §4.9, T11): what the hour bar reads out. A draft (the owner may reword): each named hour's word and
 * sentence, each rest's place, and what a place adds at some hours. STOP_IDS order (0 Golden … 8 Sunrise).
 */
export const HOUR_WORDS: readonly string[] = [
  'Golden hour',
  'Sunset',
  'Dusk',
  'Blue hour',
  'Night',
  'Deep midnight',
  'Before dawn',
  'First light',
  'Sunrise',
];
export const HOUR_SENTENCES: readonly string[] = [
  'The sun is low and warm over the sea.',
  'The sun touches the horizon.',
  'The sun has gone. The sky turns violet.',
  'The last light is under the horizon. The sea is a still mirror.',
  'Stars, the moon, and the aurora.',
  'The aurora hangs in the west. The moon is low.',
  'Grey cloud, and the first pale light.',
  'Rose cloud and mist on the water.',
  'The sun clears the land.',
];
export const REST_PLACES: readonly string[] = ['the beach', 'the cove', 'the arch', 'the falls', 'the inlet'];
/** [rest, hours (null: every hour), the words added] */
const PLACE_ADDS: readonly (readonly [number, readonly number[] | null, string])[] = [
  [1, [2], 'Lanterns light up on the water.'],
  [3, null, 'Lanterns float on the lagoon; each opens a project.'],
  [3, [4, 5], 'Fireflies over the water.'],
  [2, [3], 'The arch and its reflection make one ring.'],
  [4, [8], 'Your lantern is far out on the water.'],
];

/** The hour bar's value text: "Night at the falls", or between two named hours "Between night and deep midnight at …". */
export function hourText(rest: number, h: number): string {
  const place = REST_PLACES[rest] ?? 'the coast';
  const near = Math.round(h);
  if (Math.abs(h - near) < 0.05) return `${HOUR_WORDS[near] ?? ''} at ${place}`;
  const a = HOUR_WORDS[Math.floor(h)] ?? '';
  const b = HOUR_WORDS[Math.ceil(h)] ?? '';
  return `Between ${a.toLowerCase()} and ${b.toLowerCase()} at ${place}`;
}

/** The hour's sentence with what the place adds (the bar's description). */
export function hourSentence(rest: number, hour: number): string {
  const adds = PLACE_ADDS.filter(([r, hs]) => r === rest && (hs === null || hs.includes(hour))).map(([, , t]) => t);
  return [HOUR_SENTENCES[hour] ?? '', ...adds].join(' ');
}
