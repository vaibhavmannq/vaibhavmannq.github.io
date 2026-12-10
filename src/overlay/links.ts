import { stopIndex } from '../journey/stops';

/**
 * The place a URL names (`#night`), -1 when it names none (the visit opens at Golden). s61: the test flag `?stop=` is
 * gone (boot always writes a hash first, so it was never read; `?rest=N` opens the flight at a rest).
 */
export function targetFromLocation(hash: string): number {
  return stopIndex(hash.replace(/^#/, ''));
}
