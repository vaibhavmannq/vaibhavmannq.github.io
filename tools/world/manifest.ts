/**
 * Write public/world/manifest.json: every world file with its size, hash, loading stage and the stops that need it,
 * plus the base grids' meta and the skies' ambient light (run: node tools/world/manifest.ts, last step of `npm run world`).
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FileEntry, Manifest } from '../../src/assets/manifest.ts';
import { STOP_IDS, type StopId } from '../../src/journey/types.ts';
import { COVE_PACK, COVE_SEEN_FROM } from '../../src/world/cove.ts';
import { ARCH_SEEN_FROM, HEADLAND_PACK } from '../../src/world/headland.ts';

const world = fileURLToPath(new URL('../../public/world/', import.meta.url));
const INLINED = new Set(['manifest.json', 'base/base.json', 'sky/sky.json']);
/** What the first view needs (spec §12): the Golden sky and still, and the poster behind the name. */
const STAGE_A = new Set(['sky/golden.jpg', 'stills/golden.webp', 'stills/poster.webp']);
/** export_parts.py `_keep_old_stacks` (STACKS_KEEP_OLD=1): the A/B copy, described by base.json's `stacksOld`. Its
 * switch `?stacks=old` was removed in s51: the site no longer loads it. */
const STACKS_OLD = `${HEADLAND_PACK}stacks-old.bin`;
/** s42: the arch before its rounded opening (`?arch=old`, removed in s51: no longer loaded), described by base.json's
 * `archOld`; outside the files list. */
const ARCH_OLD = `${HEADLAND_PACK}arch-old.bin`;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

function stopsOf(path: string): StopId[] | 'all' {
  if (path === 'stills/poster.webp') return ['golden'];
  // a still has a landscape and a portrait version (plan M8 Task 11): both count against their stop
  const id = path
    .split('/')[1]
    ?.split('.')[0]
    ?.replace(/-portrait$/, '')
    // a sky's clear copy (Task 12) counts against its stop like the photo
    .replace(/-clear$/, '') as StopId;
  if ((path.startsWith('sky/') || path.startsWith('stills/')) && STOP_IDS.includes(id)) return [id];
  if (path.startsWith('base/')) return 'all';
  // the sky's own cloud map (Task 12b): one tiling texture for every hour
  if (path === 'sky/clouds.png' || path === 'sky/cards.png' || path === 'sky/cards.json') return 'all';
  // the baked light (world-to-100 Task 11): every hour's maps in one set of files, loaded with the base
  if (path.startsWith('light/')) return 'all';
  // the headland's place pack (ruling R15): counted against the stops that see the arch, not the world base
  if (path.startsWith(HEADLAND_PACK)) return STOP_IDS.filter((s) => ARCH_SEEN_FROM.has(s));
  // the cove's place pack (M3 Task 2): the cove's five stops
  if (path.startsWith(COVE_PACK)) return STOP_IDS.filter((s) => COVE_SEEN_FROM.has(s));
  throw new Error(`no stop rule for ${path}`);
}

const files: FileEntry[] = walk(world)
  .map((full) => relative(world, full).split(sep).join('/'))
  .filter((path) => !INLINED.has(path))
  // sound loads only after the visitor turns it on (plan M8 Task 9), outside the speed bar and the place budgets
  .filter((path) => !path.startsWith('sound/'))
  // the volumetric clouds' noise (volClouds.ts) is fetched by the sky itself: weather.bin (1 MB) for the high sheet
  // (s49, on by default), shape/detail only for `?sky=vol`; outside the files list (it failed here: "no stop rule")
  .filter((path) => !path.startsWith('clouds/'))
  // also fetched by their own address, never through this list (s49: each broke the run with "no stop rule"): the
  // loading screen's stills (world.css), the flight's no-GPU stills (flightUi.ts), the scanned surfaces (surface.ts)
  .filter((path) => !/^stills\/(golden-ld|rest-)/.test(path) && !path.startsWith('surfaces/'))
  // the stacks and arch before their reshapes (the `?stacks=old`/`?arch=old` A/B, removed in s51): outside the budget
  .filter((path) => path !== STACKS_OLD && path !== ARCH_OLD)
  .sort()
  .map((path) => {
    const bytes = readFileSync(join(world, path));
    return {
      path,
      bytes: bytes.byteLength,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      stage: STAGE_A.has(path) ? 'A' : 'B',
      stops: stopsOf(path),
    };
  });

const base = JSON.parse(readFileSync(join(world, 'base/base.json'), 'utf8'));
const skies = JSON.parse(readFileSync(join(world, 'sky/sky.json'), 'utf8'));
const manifest: Manifest = {
  version: 1,
  base: {
    heights: base.heights,
    ring: base.ring,
    dressing: base.dressing,
    aurora: base.aurora,
    cave: base.cave,
    arch: base.arch,
    stacks: base.stacks,
    stacksOld: base.stacksOld,
    archOld: base.archOld,
    cliffs: base.cliffs,
    grove: base.grove,
    patches: base.patches,
  },
  skies,
  files,
};
writeFileSync(join(world, 'manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`);
console.log(`manifest: ${files.length} files`);
