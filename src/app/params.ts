import { TIER_NAMES, type Tier } from '../quality/tiers';
import { type AaMode, isAaMode } from '../render/aa';

/** Flags read from the URL (spec §17). */
export interface Params {
  /** `?tier=low|mid|high` */
  tier?: Tier;
  /** `?hud`: the measuring panel. */
  hud: boolean;
  /** `?stills=on` lays the renders over the live world at the stops (they are the no-GPU fallback; D27, final review I4). */
  stills: boolean;
  /** `?webgl`: force WebGL2 even where WebGPU exists. */
  webgl: boolean;
  /** `?nogl`: behave as if no GPU path exists (tests the stills fallback). */
  nogl: boolean;
  /** `?aurora=active`: the aurora's faster state, an option for the owner (m2-references §5.1). */
  auroraActive: boolean;
  /** `?gpu`: track the GPU's time per frame (benchmarks only). */
  gpu: boolean;
  /** `?up=1`: below full size, draw the scene smaller and upscale it with a sharpen (M8.5 #17d; trial). */
  up: boolean;
  /** `?sharp=0..1`: the upscaler's sharpen strength (default 0.5). */
  sharp: number;
  /** `?aa=off|fxaa|taau`: edge smoothing (plan world-to-100 Task 8); null = the default (render/aa.ts). */
  aa: AaMode | null;
  /** `?walk`: the shore walk at the arch alone; `?walk=ride`: the whole Coast, the walk in the arch's place (src/walk/). */
  walk: 'alone' | 'ride' | null;
}

export function readParams(search: string): Params {
  const q = new URLSearchParams(search);
  const params: Params = {
    hud: q.has('hud'),
    stills: q.get('stills') === 'on',
    webgl: q.has('webgl'),
    nogl: q.has('nogl'),
    auroraActive: q.get('aurora') === 'active',
    gpu: q.has('gpu'),
    up: q.get('up') === '1',
    sharp: 0.5,
    aa: isAaMode(q.get('aa')) ? (q.get('aa') as AaMode) : null,
    walk: q.has('walk') ? (q.get('walk') === 'ride' ? 'ride' : 'alone') : null,
  };
  const sharp = Number.parseFloat(q.get('sharp') ?? '');
  if (Number.isFinite(sharp)) params.sharp = Math.min(1, Math.max(0, sharp));
  const tier = TIER_NAMES.indexOf(q.get('tier') as (typeof TIER_NAMES)[number]);
  if (tier >= 0) params.tier = tier as Tier;
  return params;
}
