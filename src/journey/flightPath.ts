/**
 * The whole flight's route (spec 2026-12-06-coast-one-flight-design.md §2; plan F1 Task 3): authored keys in coast
 * coordinates, in named segments. Each key: where, height over the ground (`agl`) or a floor above sea level (`minZ`),
 * speed (m/s) and where on the journey the light is (`at`). The `crossing` segments stand in for the four cloud passes
 * (F2): straight and low for now. Drawn and checked with tools/journey/flight_map_report.test.ts + flightMap.py.
 */
import type { Key, Table } from './flight';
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
      // Golden's camera and heading: the first frame is its composition; then low up the inlet along its east side
      { x: 9.5, y: -4, agl: 0.6, v: 4, at: 'golden>sunset@0.01' },
      { x: 10, y: 14, agl: 1.2, v: 10, at: 'golden>sunset@0.08' },
      { x: 9, y: 34, agl: 2, v: 13, at: 'golden>sunset@0.2' },
      { x: 12, y: 48, agl: 3, minZ: 9, v: 13, at: 'golden>sunset@0.27' },
    ],
  },
  {
    name: 'meadow',
    keys: [
      // up over the cliff's edge onto the meadow, across it with the sun behind, one sweeping left turn east of Sunset's
      // camera, then through its own view (heading −48°, into the sun) and on as the test flight did (owner, s46)
      { x: 20, y: 57, agl: 3, minZ: 19.5, v: 12, at: 'golden>sunset@0.33' },
      { x: 34, y: 62, agl: 3, v: 13, at: 'golden>sunset@0.4' },
      { x: 60, y: 66, agl: 3, v: 14, at: 'golden>sunset@0.52' },
      { x: 88, y: 72, agl: 2.6, v: 13, at: 'golden>sunset@0.7' },
      { x: 102, y: 85, agl: 2.4, v: 12, at: 'golden>sunset@0.88' },
      { x: 86, y: 96, agl: 1.4, v: 11, at: 'sunset>dusk@0.01' },
      { x: 77, y: 105, agl: 2.2, v: 12, at: 'sunset>dusk@0.015' },
      { x: 64, y: 118, agl: 3.2, v: 13, at: 'sunset>dusk@0.02' },
      { x: 45, y: 132, agl: 3.4, v: 15, at: 'sunset>dusk@0.03' },
    ],
  },
  {
    name: 'headland',
    keys: [
      // along the headland's north edge at treetop height, its grove (x −47…−21, y 131…150) close on the left
      { x: 28, y: 151, agl: 3.2, minZ: 17.5, v: 16, at: 'sunset>dusk@0.12' },
      { x: 5, y: 156, agl: 3.2, minZ: 18, v: 18, at: 'sunset>dusk@0.35' },
      { x: -20, y: 157.5, agl: 3.2, minZ: 18.5, v: 19, at: 'sunset>dusk@0.6' },
      { x: -42, y: 157.5, agl: 3.6, minZ: 18.5, v: 20, at: 'sunset>dusk@0.8' },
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
      // up off the lantern line, then fast and straight towards the arch (F2 puts it in cloud)
      { x: -180, y: 222, agl: 9, minZ: 9, v: 30, at: 'dusk>bluehour@0.34' },
      { x: -210, y: 252, agl: 30, minZ: 30, v: 80, at: 'dusk>bluehour@0.4' },
      { x: -500, y: 560, agl: 30, minZ: 30, v: 170, at: 'dusk>bluehour@0.6' },
      { x: -880, y: 920, agl: 12, minZ: 12, v: 90, at: 'dusk>bluehour@0.8' },
    ],
  },
  {
    name: 'arch',
    keys: [
      { x: -1048, y: 1065.7, agl: 4, minZ: 4, v: 32, at: 'dusk>bluehour@0.87' },
      { x: -1112.7, y: 1142.3, agl: 5, minZ: 5, v: 28, at: 'dusk>bluehour@0.92' },
      { x: -1177.4, y: 1218.9, agl: 6, minZ: 6, v: 26, at: 'dusk>bluehour@0.95' },
      { x: -1241.7, y: 1295.5, agl: 8, minZ: 8, v: 30, at: 'bluehour>night@0.02' },
      // out of the arch: a quick climbing turn west and round to the south
      { x: -1290, y: 1342, agl: 25, minZ: 25, v: 40, at: 'bluehour>night@0.04' },
      { x: -1350, y: 1345, agl: 50, minZ: 50, v: 60, at: 'bluehour>night@0.06' },
      { x: -1388, y: 1290, agl: 70, minZ: 70, v: 80, at: 'bluehour>night@0.08' },
    ],
  },
  {
    name: 'pass2',
    crossing: true,
    keys: [
      { x: -1360, y: 1180, agl: 70, minZ: 70, v: 120, at: 'bluehour>night@0.12' },
      { x: -900, y: 450, agl: 60, minZ: 60, v: 250, at: 'bluehour>night@0.45' },
      { x: -520, y: -190, agl: 50, minZ: 50, v: 250, at: 'bluehour>night@0.8' },
      { x: -430, y: -335, agl: 30, minZ: 40, v: 60, at: 'bluehour>night@0.9' },
    ],
  },
  {
    name: 'lagoon',
    keys: [
      // in over the low gap in the bowl's west wall (14 m at azimuth 285; BOWL centre (−320, −380), walls 44 m round),
      // down to the water, a turn left past Night's camera, then straight at the falls and up them, out over the lip
      { x: -392, y: -357, agl: 6, minZ: 24, v: 24, at: 'bluehour>night@0.93' },
      { x: -363, y: -369, agl: 4, minZ: 18, v: 20, at: 'bluehour>night@0.95' },
      { x: -343, y: -385, agl: 3, minZ: 7, v: 16, at: 'bluehour>night@0.97' },
      { x: -325, y: -403, agl: 3, minZ: 3, v: 13, at: 'bluehour>night@0.99' },
      { x: -310, y: -404, agl: 3, minZ: 3, v: 12, at: 'night>midnight@0.01' },
      { x: -302, y: -380, agl: 3, minZ: 3, v: 12, at: 'night>midnight@0.02' },
      { x: -312, y: -360, agl: 3, minZ: 4, v: 12, at: 'night>midnight@0.03' },
      { x: -319, y: -349, agl: 3, minZ: 22, v: 10, at: 'night>midnight@0.04' },
      { x: -321, y: -332, agl: 3, minZ: 52, v: 10, at: 'night>midnight@0.05' },
      { x: -321, y: -312, agl: 6, minZ: 58, v: 18, at: 'night>midnight@0.07' },
    ],
  },
  {
    name: 'pass3',
    crossing: true,
    keys: [
      // a climbing right turn off the lip, then high and fast to the ridge's low north end (F2: through the deck, out
      // above it)
      { x: -280, y: -300, agl: 30, minZ: 90, v: 40, at: 'night>midnight@0.1' },
      { x: -200, y: -340, agl: 30, minZ: 150, v: 90, at: 'night>midnight@0.16' },
      { x: 250, y: -640, agl: 40, minZ: 330, v: 160, at: 'night>midnight@0.6' },
      { x: 530, y: -815, agl: 30, minZ: 345, v: 80, at: 'night>midnight@0.88' },
    ],
  },
  {
    name: 'ridge',
    keys: [
      // s46 owner ride: the crest's high south end is a bare block that fills the frame from any side. Down the low north
      // end of the crest (the block far ahead against the sky), a right turn at the deck into Midnight's own view (west,
      // the aurora), straight off the edge over the drop
      { x: 580, y: -858, agl: 30, minZ: 335, v: 30, at: 'night>midnight@0.94' },
      { x: 601, y: -905, agl: 5, v: 18, at: 'night>midnight@0.98' },
      { x: 602, y: -938, agl: 3, v: 14, at: 'midnight>beforedawn@0.02' },
      { x: 594, y: -950, agl: 3, v: 13, at: 'midnight>beforedawn@0.04' },
      { x: 575, y: -951, agl: 3, minZ: 288, v: 14, at: 'midnight>beforedawn@0.06' },
      { x: 535, y: -947, agl: 3, minZ: 285, v: 22, at: 'midnight>beforedawn@0.1' },
    ],
  },
  {
    name: 'pass4',
    crossing: true,
    keys: [
      // a long glide down towards the cove, bending right to the north-west (F2: down through the deck)
      { x: 440, y: -900, agl: 30, minZ: 250, v: 60, at: 'midnight>beforedawn@0.2' },
      { x: 150, y: -560, agl: 30, minZ: 140, v: 160, at: 'midnight>beforedawn@0.6' },
      { x: -60, y: -260, agl: 10, minZ: 30, v: 140, at: 'beforedawn>firstlight@0.6' },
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
      // s46 owner ride: climbing the cliff to Sunrise's camera filled the frame with rock. Instead the end mirrors the start:
      // from First light's view up the inlet low over the water, then a long climb out over the headland into the sunrise
      // (the sun low on the right)
      { x: -52, y: 20, agl: 1.6, minZ: 1.6, v: 12, at: 'firstlight>sunrise@0.35' },
      { x: -44, y: 62, agl: 4, minZ: 4, v: 12, at: 'firstlight>sunrise@0.6' },
      { x: -36, y: 104, agl: 14, minZ: 14, v: 12, at: 'firstlight>sunrise@0.8' },
      { x: -28, y: 146, agl: 30, minZ: 45, v: 12, at: 'firstlight>sunrise@0.92' },
      { x: -20, y: 190, agl: 40, minZ: 70, v: 12, at: 'firstlight>sunrise@1' },
    ],
  },
];

/**
 * The flight's acts (plan F2 Task 4): which group of places the camera is among. Parts of the other acts are hidden,
 * and the act changes only in the middle of a cloud pass, where nothing is seen.
 */
export const ACTS = ['cove', 'arch', 'lagoon', 'ridge'] as const;
export type Act = (typeof ACTS)[number];
/** a crossing's act is the one it leaves; it hands over at its middle (actAt) */
export const SEGMENT_ACT: Record<SegmentName, Act> = {
  beach: 'cove',
  meadow: 'cove',
  headland: 'cove',
  dive: 'cove',
  pass1: 'cove',
  arch: 'arch',
  pass2: 'arch',
  lagoon: 'lagoon',
  pass3: 'lagoon',
  ridge: 'ridge',
  pass4: 'ridge',
  beach2: 'cove',
  rise: 'cove',
};

/** The act at `s` metres: a crossing's first half is the act it leaves, its second half the act it reaches. */
export function actAt(table: Table, path: readonly Segment[], s: number): Act {
  let at = 0;
  for (let i = 0; i < path.length; i++) {
    const seg = path[i] as Segment;
    const next = path[i + 1];
    const s0 = table.keyS[at] as number;
    const s1 = next ? (table.keyS[at + seg.keys.length] as number) : Number.POSITIVE_INFINITY;
    if (s < s1) {
      if (seg.crossing && next) {
        const mid = (s0 + (table.keyS[at + seg.keys.length - 1] as number)) / 2;
        return s < mid ? SEGMENT_ACT[seg.name] : SEGMENT_ACT[next.name];
      }
      return SEGMENT_ACT[seg.name];
    }
    at += seg.keys.length;
  }
  return SEGMENT_ACT[(path[path.length - 1] as Segment).name];
}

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
