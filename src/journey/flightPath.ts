/**
 * The four scenes' route (vision 2026-12-06-coast-four-scenes-vision.md, D79/D80): four moves between five rests, three
 * of them long open crossings (s47: the cloud passes are gone, owner: "i don't like the concept of clouds at all"; the
 * light now turns evenly through every hour on the way, `lightFlow`). Each key: where, height over the ground (`agl`) or a floor above sea level (`minZ`),
 * speed (m/s), where on the journey the light is (`at`), and for a rest the view it settles on. Drawn and checked with
 * tools/journey/flight_map_report.test.ts + flightMap.py.
 *
 * R0 Golden (opening) → move 1 → R1 Sunset (the cove) → move 2, crossing 1 → R2 Blue hour (the arch) → move 3,
 * crossing 2 → R3 Night (the falls) → move 4, crossing 3 → R4 the inlet at sunrise.
 */
import type { Key, LightFlow, RestView } from './flight';
import { SHOTS } from './shots';
import { stopIndex } from './stops';
import { stopCentre, type Track } from './timeline';
import type { StopId } from './types';

export type SegmentName =
  | 'cove'
  | 'ribbon'
  | 'pass1'
  | 'flats'
  | 'arch'
  | 'pass2'
  | 'lagoon'
  | 'falls'
  | 'pass3'
  | 'inlet';

export interface Segment {
  name: SegmentName;
  keys: Key[];
  /** a long open crossing between places (was a cloud pass until s47) */
  crossing?: boolean;
}

/**
 * s49 (scene 2, "composition and scale"): Blue hour's rest no longer uses its render camera's 20 mm, 9° up (the arch
 * small in a big sky): 24 mm, 3.5° up, turned 2° toward the stacks, so the arch dominates and closes into a full ring
 * with its reflection on the mirror-flat sea, the stacks stepping down to the right (picked from five framings).
 */
const REST_VIEW: Partial<Record<StopId, { yaw: number; pitch: number; lens: number }>> = {
  bluehour: { yaw: -67, pitch: 3.5, lens: 24 },
};
/** A stop's own view as a rest (its render camera's look and lens, or REST_VIEW's); `blend`: metres the gaze takes to turn to it. */
const view = (id: StopId, blend?: number): RestView => ({
  yaw: REST_VIEW[id]?.yaw ?? SHOTS[id].look[0],
  pitch: REST_VIEW[id]?.pitch ?? SHOTS[id].look[1],
  lens: REST_VIEW[id]?.lens ?? SHOTS[id].lens,
  ...(blend ? { blend } : {}),
});
/** a rest key on a stop's camera (`w`: the wind's corridor there, for the keys either side to lerp toward) */
const restOn = (id: StopId, at: string, rest: RestView, v = 4, w?: number): Key => ({
  x: SHOTS[id].cam[0],
  y: SHOTS[id].cam[1],
  agl: SHOTS[id].cam[2],
  v,
  at,
  rest,
  ...(w === undefined ? {} : { w }),
});

// s49: Golden's gaze turns over 90 m (was 20) so move 1's climb keeps the sun and water, not the inlet's cliff.
const GOLDEN_BLEND = 90;
export const FLIGHT_PATH: readonly Segment[] = [
  {
    // move 1, the cove: from Golden's view low up the inlet along its east side, over the cliff's edge onto the meadow,
    // across it with the sun behind, a sweeping left turn, and into Sunset's own view (into the sun)
    name: 'cove',
    keys: [
      // the wind's corridor (`w`, spec 2026-12-10 §2.2): ±6 m up the cove's first ~65 m, between the cliff and the
      // headland's rock, opening to ±40 over the meadow
      restOn('golden', 'golden', view('golden', GOLDEN_BLEND), 10, 6),
      { x: 10, y: 14, agl: 1.2, v: 12, at: 'golden>sunset@0.08', w: 6 },
      { x: 6, y: 32, agl: 2, minZ: 5, v: 15, at: 'golden>sunset@0.2', w: 6 },
      { x: 8, y: 46, agl: 3, minZ: 15, v: 16, at: 'golden>sunset@0.27', w: 6 },
      { x: 18, y: 57, agl: 3, minZ: 22.5, v: 16, at: 'golden>sunset@0.33', w: 8 },
      { x: 34, y: 62, agl: 3, v: 16, at: 'golden>sunset@0.4', w: 22 },
      { x: 60, y: 66, agl: 3, v: 17, at: 'golden>sunset@0.52' },
      { x: 88, y: 72, agl: 2.6, v: 15, at: 'golden>sunset@0.7' },
      { x: 102, y: 85, agl: 2.2, v: 11, at: 'golden>sunset@0.85' },
      // s47 (owner: "empty/plain area" on the way): the gaze turns to Sunset's view over the last 110 m, out over the sea
      // and the low sun with the meadow below, not up the backlit slope ahead (150 m looks into the hill)
      // s49 (move 2's "dark drop"): leaving, the gaze keeps Sunset's sun and the inlet's mouth over 320 m, through the drop
      // off the cliff (at 110 it faced the shaded far shore of the inlet)
      restOn('sunset', 'sunset', { ...view('sunset', 110), blendOut: 320 }, 12),
    ],
  },
  {
    // move 2: back across the meadow, off the cove's east cliff and down onto Dusk's lantern ribbon in the inlet
    // (lanterns.ts: (−12, 52) → (−150, 190)), along it towards the sea
    name: 'ribbon',
    keys: [
      { x: 66, y: 88, agl: 2.5, v: 16, at: 'sunset>dusk@0.05' },
      { x: 44, y: 76, agl: 3, v: 21, at: 'sunset>dusk@0.12' },
      { x: 30, y: 68, agl: 4, minZ: 23, v: 24, at: 'sunset>dusk@0.2', w: 30 },
      // s49 (move 2's "dark drop"): off the cliff over ~80 m, not ~30 (the gaze had pitched ~26° down into the shaded
      // inlet floor); 4 m over the ribbon at Dusk, 2.5 by the next key
      // the wind keeps among Dusk's lanterns: ±15 m from the cliff's edge to the ribbon's end
      { x: 16, y: 62, agl: 8, minZ: 22, v: 26, at: 'sunset>dusk@0.3', w: 15 },
      { x: 0, y: 57, agl: 3, minZ: 16, v: 28, at: 'sunset>dusk@0.42', w: 15 },
      { x: -16, y: 62, agl: 2.5, minZ: 10, v: 29, at: 'sunset>dusk@0.55', w: 15 },
      { x: -36, y: 78, agl: 2.5, minZ: 4, v: 30, at: 'dusk', w: 15 },
      { x: -64, y: 104, agl: 2.5, minZ: 2.5, v: 32, at: 'dusk>bluehour@0.06', w: 15 },
    ],
  },
  {
    // pass 1: up off the ribbon into cloud, fast towards the arch
    name: 'pass1',
    crossing: true,
    keys: [
      // the wind: ±60 m over the open sea, ±30 by the arch and its stacks (it goes over a stack: journey/clear.ts)
      { x: -90, y: 130, agl: 6, minZ: 6, v: 40, at: 'dusk>bluehour@0.12', w: 15 },
      { x: -118, y: 160, agl: 16, minZ: 16, v: 90, at: 'dusk>bluehour@0.2', w: 15 },
      { x: -150, y: 200, agl: 30, minZ: 30, v: 200, at: 'dusk>bluehour@0.3', w: 15 },
      { x: -420, y: 580, agl: 30, minZ: 30, v: 330, at: 'dusk>bluehour@0.55', w: 60 },
      { x: -870, y: 1102.8, agl: 6, minZ: 6, v: 50, at: 'dusk>bluehour@0.9', w: 30 },
    ],
  },
  {
    // out over the flats, the arch growing ahead, settling short of the opening on Blue hour's view through it
    name: 'flats',
    keys: [
      { x: -925, y: 1124.4, agl: 2, minZ: 2, v: 32, at: 'dusk>bluehour@0.97', w: 30 },
      restOn('bluehour', 'bluehour', view('bluehour', 60), 20, 3),
    ],
  },
  {
    // move 3: straight through the opening (Blue hour's view looks square through it), then up into cloud
    name: 'arch',
    keys: [
      // the wind: ±3 m through the opening, then open water
      { x: -1059.4, y: 1175.9, agl: 3, minZ: 3, v: 36, at: 'bluehour>night@0.01', w: 3 },
      { x: -1120, y: 1199.2, agl: 8, minZ: 8, v: 48, at: 'bluehour>night@0.02', w: 3 },
      { x: -1171.4, y: 1218.9, agl: 12, minZ: 12, v: 56, at: 'bluehour>night@0.03', w: 20 },
      { x: -1215, y: 1236, agl: 18, minZ: 18, v: 66, at: 'bluehour>night@0.04', w: 60 },
    ],
  },
  {
    // pass 2: a climbing left turn into cloud, south to the crater, high and fast
    name: 'pass2',
    crossing: true,
    keys: [
      // a wide climbing turn (s47: a ~35 m one whipped the gaze round at ~95°/s)
      { x: -1262, y: 1262, agl: 30, minZ: 30, v: 66, at: 'bluehour>night@0.06' },
      { x: -1318, y: 1246, agl: 45, minZ: 45, v: 72, at: 'bluehour>night@0.08' },
      { x: -1345, y: 1195, agl: 60, minZ: 60, v: 90, at: 'bluehour>night@0.1' },
      { x: -1335, y: 1120, agl: 70, minZ: 70, v: 200, at: 'bluehour>night@0.13' },
      { x: -800, y: 300, agl: 60, minZ: 60, v: 400, at: 'bluehour>night@0.45' },
      // the wind: ±40 m over the landfall and the plain, ±8 through the bowl's west gap
      { x: -520, y: -170, agl: 55, minZ: 55, v: 240, at: 'bluehour>night@0.75', w: 40 },
      { x: -455, y: -285, agl: 45, minZ: 45, v: 90, at: 'bluehour>night@0.85', w: 40 },
      { x: -405, y: -345, agl: 30, minZ: 34, v: 60, at: 'bluehour>night@0.91', w: 8 },
    ],
  },
  {
    // in over the low gap in the bowl's west wall (BOWL centre (−320, −380)), down to the water, across it to Night's
    // pocket on the south wall, the gaze turning onto the falls as it settles
    name: 'lagoon',
    keys: [
      { x: -385, y: -360, agl: 6, minZ: 22, v: 44, at: 'bluehour>night@0.93', w: 8 },
      { x: -363, y: -369, agl: 4, minZ: 18, v: 36, at: 'bluehour>night@0.95', w: 8 },
      { x: -345, y: -390, agl: 3, minZ: 6, v: 26, at: 'bluehour>night@0.97', w: 8 },
      { x: -326, y: -405, agl: 3, minZ: 3, v: 16, at: 'bluehour>night@0.99', w: 8 },
      // s47: the path arrives ~160° from the view (over the bowl's west gap, the camera in the south pocket): the gaze
      // turns over the whole descent, onto the falls as it drops into the bowl (90 m whipped it round at ~90°/s)
      restOn('night', 'night', view('night', 170), 13, 6),
    ],
  },
  {
    // move 4: across the lagoon straight at the falls and up them, out over the lip
    name: 'falls',
    keys: [
      // the wind: ±6 m up the falls' face
      { x: -318, y: -395, agl: 2, minZ: 2, v: 16, at: 'night>midnight@0.005', w: 6 },
      { x: -319, y: -370, agl: 3, minZ: 4, v: 22, at: 'night>midnight@0.01', w: 6 },
      { x: -319, y: -349, agl: 3, minZ: 30, v: 22, at: 'night>midnight@0.02', w: 6 },
      { x: -321, y: -332, agl: 3, minZ: 52, v: 22, at: 'night>midnight@0.03', w: 6 },
      { x: -321, y: -318, agl: 6, minZ: 60, v: 26, at: 'night>midnight@0.05', w: 6 },
    ],
  },
  {
    // crossing 3 (s47, owner: "waterfall to sunrise must have a seamless transition ... ending must feel good"): out over
    // the falls' lip, a long climb over the high ground with the dawn coming up ahead, the light turning evenly from the
    // aurora's night through Midnight, Before dawn and First light, over the cliff's edge west of the inlet, then one long
    // glide down onto the wet sand, the gaze turning to the headland across the water as it settles
    name: 'pass3',
    crossing: true,
    keys: [
      // the wind: ±40 m over the high heath, ±25 at the cliff's edge, closing into the inlet's rest
      { x: -302, y: -292, agl: 30, minZ: 82, v: 40, at: 'night>midnight@0.2', w: 40 },
      { x: -235, y: -222, agl: 42, minZ: 60, v: 100, at: 'midnight>beforedawn@0.3', w: 40 },
      { x: -160, y: -145, agl: 36, minZ: 40, v: 90, at: 'beforedawn>firstlight@0.25', w: 40 },
      { x: -112, y: -88, agl: 26, minZ: 50, v: 45, at: 'beforedawn>firstlight@0.8', w: 25 },
      // over the cliff's edge (its trees ~38 m) and one even glide down (s47: two keys made a 50 m/s drop)
      { x: -98, y: -70, agl: 12, minZ: 45, v: 36, at: 'firstlight>sunrise@0.2', w: 25 },
      { x: -84, y: -52, agl: 12, minZ: 33, v: 28, at: 'firstlight>sunrise@0.45', w: 15 },
      { x: -74, y: -38, agl: 4, minZ: 20, v: 22, at: 'firstlight>sunrise@0.65', w: 8 },
      { x: -66, y: -25, agl: 4, minZ: 9, v: 16, at: 'firstlight>sunrise@0.85', w: 4 },
    ],
  },
  {
    // the glide ends on the wet sand: the still water, the headland mirrored at sunrise
    name: 'inlet',
    keys: [restOn('firstlight', 'sunrise', view('firstlight', 130), 12, 4)],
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

/**
 * The light's flow over the journey (flight.ts `LightFlow`): only the rides between stops count, so a move's light never
 * holds on a stop it passes (s47: the sky stood still, then jumped). Pure.
 */
export function lightFlow(track: Track): LightFlow {
  const rides = track.segments.filter((s) => s.kind === 'flight');
  return {
    g(u) {
      let x = 0;
      for (const r of rides) x += Math.max(0, Math.min(r.end - r.start, u - r.start));
      return x;
    },
    inv(x) {
      let left = x;
      for (const r of rides) {
        const len = r.end - r.start;
        if (left <= len) return r.start + Math.max(0, left);
        left -= len;
      }
      const last = rides[rides.length - 1];
      return last ? last.end : 0;
    },
  };
}
