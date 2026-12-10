import { STOPS } from '../../src/journey/stops';
import { buildTrack, type FrameState, frameAt } from '../../src/journey/timeline';

/**
 * s62 (Stage 3 spec §4.1): every frame the journey can show with no hour in the visitor's hand ("the diagonal"): each
 * stop and 200 samples through every ride, with and without reduced motion. The place/hour split must leave all of
 * them as they were.
 */
export function diagonal(): FrameState[] {
  const track = buildTrack(STOPS);
  const out: FrameState[] = [];
  for (const reduced of [false, true])
    for (const s of track.segments) {
      const n = s.kind === 'stop' ? 3 : 200;
      for (let i = 0; i <= n; i++)
        out.push(frameAt(track, s.start + ((s.end - s.start) * i) / n - (i === n ? 1e-9 : 0), reduced));
    }
  return out;
}
