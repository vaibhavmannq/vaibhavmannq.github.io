/**
 * The test flight (review session after s45, 2026-12-06; `?flight=1`). One continuous shot in the grammar of the owner's
 * FPV reels: low through Sunset's meadow into the sun, across the headland's top, a dive off its west edge, a bank onto
 * Dusk's lantern ribbon a few metres over the water with the arch ahead, then a climb into cloud. The camera is carried
 * (time, not scroll, moves it); the pointer or a tilt steers it a few metres; holding slows it to a quarter.
 *
 * Throwaway until the owner rides it: it decides whether the one-flight idea ("Coast, rethought") is built.
 * Coast axes: x east, y north, z up (metres). The world (light, sets, lanterns) follows a journey position `u` laid
 * along the path, so the hour turns as it would on the rides it borrows.
 */
import type { Key } from './flight';

/** The test path (coast.py heights via the cove's 4 m patch; s45 review map). */
export const TEST_KEYS: readonly Key[] = [
  // Sunset's own camera and heading (−48°, into the sun): the ready frame is the stop's composition. The hour holds
  // at sunset over the meadow and turns while crossing the headland.
  { x: 86, y: 96, agl: 0.6, v: 5, at: 'sunset>dusk@0.01' },
  { x: 77, y: 105, agl: 2.2, v: 10, at: 'sunset>dusk@0.015' },
  { x: 64, y: 118, agl: 3.2, v: 12, at: 'sunset>dusk@0.02' },
  { x: 45, y: 132, agl: 3.4, v: 14, at: 'sunset>dusk@0.03' },
  // along the headland's north edge at treetop height, its grove (x −47…−21, y 131…150) passing close on the left
  { x: 28, y: 149, agl: 3.2, minZ: 17.5, v: 16, at: 'sunset>dusk@0.12' },
  { x: 5, y: 154, agl: 3.2, minZ: 18, v: 18, at: 'sunset>dusk@0.35' },
  { x: -20, y: 155, agl: 3.2, minZ: 18.5, v: 19, at: 'sunset>dusk@0.6' },
  { x: -42, y: 155, agl: 3.6, minZ: 18.5, v: 20, at: 'sunset>dusk@0.8' },
  // off the north-west corner, down to the water, onto the lantern ribbon (y = 40 − x)
  { x: -60, y: 154, agl: 12, minZ: 12, v: 22, at: 'sunset>dusk@0.92' },
  { x: -82, y: 151, agl: 2.8, minZ: 2.8, v: 22, at: 'dusk>bluehour@0.03' },
  { x: -106, y: 150, agl: 2.3, minZ: 2.3, v: 20, at: 'dusk>bluehour@0.1' },
  { x: -130, y: 170, agl: 2.3, minZ: 2.3, v: 20, at: 'dusk>bluehour@0.2' },
  { x: -158, y: 198, agl: 3, minZ: 3, v: 20, at: 'dusk>bluehour@0.3' },
  // the climb: steep, straight into the cloud (the veil stands in for cloud cards on the path until the spec)
  { x: -180, y: 222, agl: 9, minZ: 9, v: 19, at: 'dusk>bluehour@0.34' },
  { x: -198, y: 242, agl: 28, minZ: 28, v: 17, at: 'dusk>bluehour@0.38' },
  { x: -212, y: 258, agl: 56, minZ: 56, v: 15, at: 'dusk>bluehour@0.42' },
  { x: -222, y: 270, agl: 88, minZ: 88, v: 13, at: 'dusk>bluehour@0.45' },
];

/**
 * The open-water test (`?flight=sea`, 2026-12-06): Coast's long rides are >90 % of its travel and mostly open sea, so this
 * flies one of them as it stands today, nothing added: from Dusk's lantern ribbon ~1.4 km low over the sea to the arch,
 * through its opening (arch.bin: clear 0–39 m high, ≥10 m wide along 140°/320° through local (−6, 0), i.e. world
 * (−1177.4, 1218.9)), out the far side and up into cloud. The line from the cove to the arch runs at 315°, the opening's
 * own heading, so the arch grows dead ahead the whole way. Ground: open sea (−22 m), then Blue hour's flats (−0.2 m).
 */
export const SEA_KEYS: readonly Key[] = [
  { x: -96, y: 136, agl: 2.4, minZ: 2.4, v: 6, at: 'dusk>bluehour@0.1' },
  { x: -126, y: 166, agl: 2.4, minZ: 2.4, v: 16, at: 'dusk>bluehour@0.16' },
  { x: -170, y: 210, agl: 2.6, minZ: 2.6, v: 26, at: 'dusk>bluehour@0.24' },
  { x: -320, y: 358, agl: 3, minZ: 3, v: 36, at: 'dusk>bluehour@0.36' },
  { x: -520, y: 556, agl: 3.2, minZ: 3.2, v: 38, at: 'dusk>bluehour@0.5' },
  { x: -720, y: 752, agl: 3.2, minZ: 3.2, v: 38, at: 'dusk>bluehour@0.64' },
  { x: -900, y: 930, agl: 3, minZ: 3, v: 34, at: 'dusk>bluehour@0.77' },
  // onto the opening's own line (140°/320°) 200 m out, slowing for the pass
  { x: -1048, y: 1065.7, agl: 4, minZ: 4, v: 26, at: 'dusk>bluehour@0.87' },
  { x: -1112.7, y: 1142.3, agl: 5, minZ: 5, v: 22, at: 'dusk>bluehour@0.92' },
  { x: -1177.4, y: 1218.9, agl: 6, minZ: 6, v: 20, at: 'dusk>bluehour@0.95' },
  { x: -1241.7, y: 1295.5, agl: 8, minZ: 8, v: 20, at: 'dusk>bluehour@0.97' },
  // the climb into cloud
  { x: -1280, y: 1341, agl: 30, minZ: 30, v: 18, at: 'dusk>bluehour@0.98' },
  { x: -1305, y: 1371, agl: 65, minZ: 65, v: 15, at: 'dusk>bluehour@0.99' },
  { x: -1318, y: 1387, agl: 95, minZ: 95, v: 13, at: 'dusk>bluehour@0.995' },
];

/** The test flights by `?flight=` value; their opening place (loaded first). */
export const FLIGHTS: Readonly<Record<string, { keys: readonly Key[]; opens: string }>> = {
  '1': { keys: TEST_KEYS, opens: 'sunset' },
  sea: { keys: SEA_KEYS, opens: 'dusk' },
};
