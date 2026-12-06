/**
 * The whole flight's route (spec 2026-12-06-coast-one-flight-design.md §2; plan F1 Task 3): authored keys in coast
 * coordinates, in named segments. Each key: where, height over the ground (`agl`) or a floor above sea level (`minZ`),
 * speed (m/s) and where on the journey the light is (`at`). The `crossing` segments stand in for the four cloud passes
 * (F2): straight and low for now. Drawn and checked with tools/journey/flight_map_report.test.ts + flightMap.py.
 */
import type { Key } from './flight';
import { stopIndex } from './stops';
import { stopCentre, type Track } from './timeline';

export type SegmentName =
  | 'beach'
  | 'meadow'
  | 'headland'
  | 'dive'
  | 'pass1'
  | 'arch'
  | 'pass2'
  | 'lagoon'
  | 'pass3'
  | 'ridge'
  | 'pass4'
  | 'beach2'
  | 'rise';

export interface Segment {
  name: SegmentName;
  keys: Key[];
  /** a cloud pass (F2); F1 flies it as a plain low crossing */
  crossing?: boolean;
}

export const FLIGHT_PATH: readonly Segment[] = [
  {
    name: 'beach',
    keys: [
      // Golden's camera and heading: the first frame is its composition; then low up the inlet over the water
      { x: 9.5, y: -4, agl: 0.6, v: 4, at: 'golden>sunset@0.01' },
      { x: 6, y: 12, agl: 1.2, v: 10, at: 'golden>sunset@0.08' },
      { x: -4, y: 50, agl: 1.8, v: 14, at: 'golden>sunset@0.25' },
      { x: 2, y: 90, agl: 2.2, v: 15, at: 'golden>sunset@0.45' },
    ],
  },
  {
    name: 'meadow',
    keys: [
      // up onto the meadow at the inlet's head, east across the flowers (≥2 m: spec §7), past Sunset's camera, then a
      // wide left arc so the sun swings from behind to ahead
      { x: 14, y: 108, agl: 3, v: 15, at: 'golden>sunset@0.6' },
      { x: 45, y: 106, agl: 2.4, v: 15, at: 'golden>sunset@0.78' },
      { x: 72, y: 100, agl: 2.4, v: 14, at: 'golden>sunset@0.92' },
      { x: 86, y: 96, agl: 2.2, v: 13, at: 'sunset>dusk@0.01' },
      { x: 100, y: 108, agl: 2.4, v: 13, at: 'sunset>dusk@0.015' },
      { x: 92, y: 128, agl: 2.6, v: 14, at: 'sunset>dusk@0.02' },
      { x: 72, y: 154, agl: 3, v: 15, at: 'sunset>dusk@0.04' },
    ],
  },
  {
    name: 'headland',
    keys: [
      // along the headland's north edge at treetop height, its grove (x −47…−21, y 131…150) close on the left
      { x: 45, y: 156, agl: 3.2, minZ: 17, v: 16, at: 'sunset>dusk@0.12' },
      { x: 20, y: 155, agl: 3.2, minZ: 18, v: 18, at: 'sunset>dusk@0.35' },
      { x: -5, y: 157, agl: 3.2, minZ: 18.5, v: 19, at: 'sunset>dusk@0.55' },
      { x: -30, y: 158, agl: 3.2, minZ: 18.5, v: 20, at: 'sunset>dusk@0.72' },
      { x: -46, y: 157.5, agl: 3.6, minZ: 18.5, v: 20, at: 'sunset>dusk@0.82' },
    ],
  },
  {
    name: 'dive',
    keys: [
      { x: -60, y: 154, agl: 12, minZ: 12, v: 22, at: 'sunset>dusk@0.92' },
      { x: -82, y: 151, agl: 2.8, minZ: 2.8, v: 22, at: 'dusk>bluehour@0.03' },
      { x: -106, y: 150, agl: 2.3, minZ: 2.3, v: 20, at: 'dusk>bluehour@0.1' },
      { x: -130, y: 170, agl: 2.3, minZ: 2.3, v: 20, at: 'dusk>bluehour@0.2' },
      { x: -158, y: 198, agl: 3, minZ: 3, v: 22, at: 'dusk>bluehour@0.3' },
    ],
  },
  {
    name: 'pass1',
    crossing: true,
    keys: [
      { x: -400, y: 440, agl: 3, minZ: 3, v: 60, at: 'dusk>bluehour@0.5' },
      { x: -800, y: 840, agl: 3, minZ: 3, v: 60, at: 'dusk>bluehour@0.75' },
    ],
  },
  {
    name: 'arch',
    keys: [
      { x: -1048, y: 1065.7, agl: 4, minZ: 4, v: 26, at: 'dusk>bluehour@0.87' },
      { x: -1112.7, y: 1142.3, agl: 5, minZ: 5, v: 22, at: 'dusk>bluehour@0.92' },
      { x: -1177.4, y: 1218.9, agl: 6, minZ: 6, v: 20, at: 'dusk>bluehour@0.95' },
      { x: -1241.7, y: 1295.5, agl: 8, minZ: 8, v: 22, at: 'bluehour>night@0.02' },
      // out of the arch, climbing, a wide turn west and south (away from the stacks, east of the line)
      { x: -1300, y: 1350, agl: 30, minZ: 30, v: 30, at: 'bluehour>night@0.05' },
      { x: -1380, y: 1330, agl: 60, minZ: 60, v: 40, at: 'bluehour>night@0.08' },
      { x: -1420, y: 1220, agl: 80, minZ: 80, v: 50, at: 'bluehour>night@0.12' },
    ],
  },
  {
    name: 'pass2',
    crossing: true,
    keys: [
      { x: -1250, y: 750, agl: 3, minZ: 3, v: 60, at: 'bluehour>night@0.3' },
      { x: -700, y: 120, agl: 3, minZ: 3, v: 60, at: 'bluehour>night@0.6' },
      { x: -400, y: -220, agl: 6, minZ: 6, v: 40, at: 'bluehour>night@0.85' },
    ],
  },
  {
    name: 'lagoon',
    keys: [
      // in from the north, over the falls' lip (the wall's top ~31 m) and down the falls into the crater (BOWL: centre
      // (−320, −380), wall 44 m round); across the water past Night's camera (in a pocket at the south wall), then up
      // and out over the south-east rim
      { x: -322, y: -300, agl: 8, minZ: 45, v: 26, at: 'bluehour>night@0.92' },
      { x: -321, y: -332, agl: 8, minZ: 52, v: 18, at: 'bluehour>night@0.95' },
      { x: -320, y: -350, agl: 3, minZ: 22, v: 16, at: 'bluehour>night@0.97' },
      { x: -319, y: -364, agl: 3, minZ: 5, v: 15, at: 'bluehour>night@0.99' },
      { x: -318, y: -378, agl: 3, minZ: 3, v: 14, at: 'night>midnight@0.01' },
      { x: -314, y: -404, agl: 3, minZ: 3, v: 14, at: 'night>midnight@0.03' },
      { x: -300, y: -407, agl: 3, minZ: 14, v: 14, at: 'night>midnight@0.06' },
      { x: -287, y: -413, agl: 10, minZ: 46, v: 13, at: 'night>midnight@0.09' },
      { x: -266, y: -428, agl: 12, minZ: 56, v: 18, at: 'night>midnight@0.13' },
    ],
  },
  {
    name: 'pass3',
    crossing: true,
    keys: [
      { x: 0, y: -640, agl: 3, minZ: 120, v: 60, at: 'night>midnight@0.45' },
      { x: 420, y: -1000, agl: 3, minZ: 250, v: 50, at: 'night>midnight@0.82' },
    ],
  },
  {
    name: 'ridge',
    keys: [
      // the crossing has climbed above the deck: in over the ridge's steep west face, onto the crest, north along it past Midnight's camera (the drop and the deck on
      // the left), down its north end
      { x: 530, y: -1050, agl: 8, minZ: 300, v: 30, at: 'night>midnight@0.9' },
      { x: 590, y: -1030, agl: 5, v: 18, at: 'night>midnight@0.96' },
      { x: 600, y: -995, agl: 5, v: 16, at: 'midnight>beforedawn@0.01' },
      { x: 605, y: -950, agl: 4, v: 16, at: 'midnight>beforedawn@0.04' },
      { x: 603, y: -900, agl: 6, v: 18, at: 'midnight>beforedawn@0.08' },
      { x: 588, y: -850, agl: 10, v: 22, at: 'midnight>beforedawn@0.12' },
    ],
  },
  {
    name: 'pass4',
    crossing: true,
    keys: [
      { x: 300, y: -520, agl: 3, v: 60, at: 'midnight>beforedawn@0.5' },
      { x: -100, y: -120, agl: 3, minZ: 3, v: 40, at: 'beforedawn>firstlight@0.8' },
    ],
  },
  {
    name: 'beach2',
    keys: [
      { x: -70, y: -50, agl: 1.5, minZ: 1.5, v: 16, at: 'beforedawn>firstlight@0.95' },
      { x: -60, y: -14, agl: 1.2, v: 12, at: 'firstlight>sunrise@0.1' },
    ],
  },
  {
    name: 'rise',
    keys: [
      { x: -20, y: -20, agl: 2, v: 10, at: 'firstlight>sunrise@0.5' },
      { x: 30, y: -40, agl: 2, v: 8, at: 'firstlight>sunrise@0.95' },
      { x: 10, y: 0, agl: 30, minZ: 60, v: 8, at: 'firstlight>sunrise@1' },
    ],
  },
];

/** The segments' keys joined into one list. */
export function flightKeys(): Key[] {
  return FLIGHT_PATH.flatMap((s) => s.keys);
}

/**
 * Where on the journey a key's light is: `'sunset'` → that stop's centre; `'a>b@t'` → that ride's start plus t of its
 * length. Unknown names give NaN (the route test catches them).
 */
export function uOfAt(track: Track, at: string): number {
  const [ids = '', t] = at.split('@');
  if (t === undefined) return stopCentre(track, stopIndex(ids as never));
  const [from = '', to = ''] = ids.split('>');
  const seg = track.segments.find(
    (s) => s.kind === 'flight' && s.from === stopIndex(from as never) && s.to === stopIndex(to as never),
  );
  return seg ? seg.start + Number(t) * (seg.end - seg.start) : Number.NaN;
}
