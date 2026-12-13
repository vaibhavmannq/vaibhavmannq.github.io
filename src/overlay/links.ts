import { REST_STOPS } from '../journey/scenes';

/**
 * The rest a visit opens on: `?rest=N` (a postcard's link) or `?stay=N`, else the rest of the place an older address
 * names (`#night`), else the opening one (0). Out of range: the nearest rest.
 */
export function openingRest(search: string, hash: string): number {
  const q = new URLSearchParams(search);
  const asked = q.get('rest') ?? q.get('stay');
  if (asked !== null && asked !== '') {
    const n = Number(asked);
    if (Number.isInteger(n)) return Math.max(0, Math.min(REST_STOPS.length - 1, n));
  }
  const named = hash.replace(/^#/, '');
  return Math.max(
    0,
    REST_STOPS.findIndex((stops) => stops.some((s) => s === named)),
  );
}
