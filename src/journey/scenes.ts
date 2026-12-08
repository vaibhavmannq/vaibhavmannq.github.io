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
