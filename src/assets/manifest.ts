import type { RGB, StopId } from '../journey/types';
import type { GridMeta, RingMeta } from '../world/heights';

/** A: needed for the first view. B: everything else, fetched once A is in (spec §12). */
export type Stage = 'A' | 'B';

export interface FileEntry {
  /** Relative to /world/. */
  path: string;
  bytes: number;
  sha256: string;
  stage: Stage;
  /** The stops that need this file, or 'all' for the world base. */
  stops: StopId[] | 'all';
}

export interface SkyAmbient {
  ambientSky: RGB;
  ambientGround: RGB;
}

/** The distant trees and scrub (tools/world/bake_dressing.py): the file and how many of each kind it holds. */
export interface DressingMeta {
  file: string;
  trees: number;
  scrub: number;
}

/** The cave baked from the Blender scene (tools/world/blender/export_parts.py): the counts that lay out cave.bin. */
export interface CaveMeta {
  file: string;
  shellVerts: number;
  shellTris: number;
  floorVerts: number;
  floorTris: number;
  fungi: number;
  /** Int16 units per metre. */
  scale: number;
  /** The range the shell's `open` byte covers. */
  openLo: number;
  openHi: number;
}

/** The arch baked from the Blender scene (export_parts.py `export_arch`): the counts that lay out arch.bin. */
export interface ArchMeta {
  file: string;
  verts: number;
  tris: number;
  /** 2: Uint16 triangles, 4: Uint32. */
  indexBytes: 2 | 4;
  /** Int16 units per metre. */
  scale: number;
  /** The arch's origin, coast x and y (coast.py's ARCH pos); positions are around it at sea level. */
  x: number;
  y: number;
}

/** The headland stacks (export_parts.py `export_stacks`): stacks.bin has arch.bin's layout, around the line's middle. */
export type StacksMeta = ArchMeta;

/** The cove's cliff columns (export_parts.py `export_cliffs`): cliffs.bin has arch.bin's layout, around their middle. */
export type CliffsMeta = ArchMeta;

/** The cove's trees and shrubs (export_parts.py `export_grove`): the counts that lay out grove.bin (src/world/grove.ts). */
export interface GroveMeta {
  file: string;
  /** Int16 units per metre in a model's own frame. */
  scale: number;
  instances: number;
  protos: { kind: string; woodVerts: number; woodTris: number; cards: number }[];
}

/** A height patch finer than the 8 m base (Task 10): a GridMeta with its id and file (z = lo + q · (hi − lo) / 65535). */
export interface PatchMeta extends GridMeta {
  id: string;
  file: string;
}

export interface Manifest {
  version: 1;
  base: {
    heights: GridMeta;
    ring: RingMeta;
    dressing?: DressingMeta;
    aurora?: { file: string };
    cave?: CaveMeta;
    arch?: ArchMeta;
    stacks?: StacksMeta;
    /** The stacks before Task 19e's reshape (stacks-old.bin), loaded only on `?stacks=old`; outside the files list. */
    stacksOld?: StacksMeta;
    /** The arch before s42's rounded opening (arch-old.bin), loaded only on `?arch=old`; outside the files list. */
    archOld?: ArchMeta;
    cliffs?: CliffsMeta;
    grove?: GroveMeta;
    /** finer ground near places (plan world-to-100 Task 10): bake_base.py --patches */
    patches?: PatchMeta[];
  };
  skies: Partial<Record<StopId, SkyAmbient & { file: string; clear?: string }>>;
  files: FileEntry[];
}

export interface Budgets {
  stageABytes: number;
  perStopBytes: number;
  /** The files every stop shares (heights, ring, colour map, dressing). */
  baseBytes: number;
}

/** Spec §14: the first view's world files stay under 1.2 MB (1.6 MB with code); each stop adds at most 3 MB. */
/**
 * D30: 5 MB per place. The base was 1 MB until D53 relaxed the limits (≈ 10 MB before the first place): 5 MB in s30
 * (the baked light's 3.1 MB joined it); 6.8 MB since s33 (s32's clear skies and cloud cards, s33's 42-cloud atlas): with
 * Golden's pack (3.11 MB) and stage A that is 9.5 MB before the first view, inside D53's ≈ 10 MB.
 */
export const BUDGETS: Budgets = { stageABytes: 1.2e6, perStopBytes: 5e6, baseBytes: 6.8e6 };

const mb = (bytes: number) => `${(bytes / 1e6).toFixed(2)} MB`;

export function checkBudgets(m: Manifest, b: Budgets): { ok: boolean; lines: string[] } {
  const lines: string[] = [];
  let ok = true;
  const stageA = m.files.filter((f) => f.stage === 'A').reduce((sum, f) => sum + f.bytes, 0);
  const aOver = stageA > b.stageABytes;
  ok &&= !aOver;
  lines.push(`stage A ${mb(stageA)} of ${mb(b.stageABytes)}${aOver ? ' — over' : ''}`);
  const perStop = new Map<string, number>();
  for (const f of m.files) {
    if (f.stops === 'all') continue;
    for (const stop of f.stops) perStop.set(stop, (perStop.get(stop) ?? 0) + f.bytes);
  }
  for (const [stop, bytes] of perStop) {
    const over = bytes > b.perStopBytes;
    ok &&= !over;
    lines.push(`${stop} ${mb(bytes)} of ${mb(b.perStopBytes)}${over ? ' — over' : ''}`);
  }
  const shared = m.files.filter((f) => f.stops === 'all').reduce((sum, f) => sum + f.bytes, 0);
  const baseOver = shared > b.baseBytes;
  ok &&= !baseOver;
  lines.push(`world base (shared by every stop) ${mb(shared)} of ${mb(b.baseBytes)}${baseOver ? ' — over' : ''}`);
  return { ok, lines };
}
