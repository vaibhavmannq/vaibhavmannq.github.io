import { stopIndex } from '../journey/stops';

/** The place a URL names: `#night`, or the test flag `?stop=night`. -1 when it names none (the visit opens at Golden). */
export function targetFromLocation(hash: string, search: string): number {
  const fromHash = stopIndex(hash.replace(/^#/, ''));
  if (fromHash >= 0) return fromHash;
  return stopIndex(new URLSearchParams(search).get('stop') ?? '');
}
