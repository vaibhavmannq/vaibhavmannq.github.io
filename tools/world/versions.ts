/** The version each world file's address carries (src/assets/worldUrl.ts), read off the files when the site is built. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

/** Path under /world/ → the first 8 letters of the file's SHA-256 (as in manifest.json). */
export function worldVersions(world: string): Record<string, string> {
  return Object.fromEntries(
    walk(world)
      .map((full) => [
        relative(world, full).split(sep).join('/'),
        createHash('sha256').update(readFileSync(full)).digest('hex').slice(0, 8),
      ])
      .sort(([a = ''], [b = '']) => (a < b ? -1 : 1)),
  );
}
