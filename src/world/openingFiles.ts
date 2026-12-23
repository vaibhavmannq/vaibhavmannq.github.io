import { type EarlyFile, OPTIONAL } from '../assets/loader';
import type { Manifest } from '../assets/manifest';
import { WEATHER } from './volClouds';

/** The parts made from grove.bin (the grove's own trees, and every tree and shrub that borrows its models). */
const FROM_GROVE = [
  'grove',
  'plateau-woods',
  'approach-woods',
  'lonetree',
  'scrub',
  'edge-dusk',
  'edge-sunrise',
  'rimtrees',
  'caps',
];

/**
 * Pure: the files the opening view is built from, asked for before the code that reads them runs (boot.ts). `first`:
 * what the sky and the sea wait for; `then`: the land, what stands on it and the rock, in the order they are used. Only
 * what `shown` (the opening view's parts) needs, so what only later places show still comes after it, as before. The
 * skies and the baked light are asked for by their own loaders. `onlyHere`: `?walk` (build.ts loadBase).
 */
export function openingFiles(
  base: Manifest['base'],
  shown: readonly string[],
  onlyHere = false,
): { first: EarlyFile[]; then: EarlyFile[] } {
  const then: EarlyFile[] = [{ path: 'base/ring.bin' }, { path: 'base/colour.webp' }];
  for (const p of base.patches ?? []) then.push({ path: p.file, options: OPTIONAL });
  if (base.dressing) then.push({ path: base.dressing.file, options: OPTIONAL });
  if (!onlyHere) {
    if (base.aurora) then.push({ path: base.aurora.file, options: OPTIONAL });
    then.push({ path: 'base/ground.jpg', options: OPTIONAL }, { path: 'base/ground-macro.jpg', options: OPTIONAL });
  }
  if (base.grove && FROM_GROVE.some((n) => shown.includes(n))) then.push({ path: base.grove.file });
  if (base.cliffs && !onlyHere && shown.includes('cliffs')) then.push({ path: base.cliffs.file });
  if (base.arch && shown.includes('arch')) then.push({ path: base.arch.file });
  if (base.stacks && shown.includes('stacks')) then.push({ path: base.stacks.file });
  return { first: [WEATHER, { path: 'base/heights.bin' }], then };
}
