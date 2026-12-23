import { WORLD } from '../shared/base';

/**
 * The first 8 letters of each world file's SHA-256, by its path under /world/ (vite.config.ts puts the table in the
 * build). Missing in the unit tests and the tools, where an address is the bare path.
 */
declare const __WORLD_VERSIONS__: Record<string, string> | undefined;
const VERSIONS: Record<string, string> = typeof __WORLD_VERSIONS__ === 'undefined' ? {} : __WORLD_VERSIONS__;

/**
 * The address of a world file, with its version: a file that changed has a new address, so a returning visitor never
 * gets an old file out of the browser's cache beside a new manifest. Every loader takes its addresses from here; the
 * workers are handed them.
 */
export function worldUrl(path: string, base = WORLD, versions = VERSIONS): string {
  const v = versions[path];
  return v ? `${base}${path}?v=${v}` : base + path;
}
