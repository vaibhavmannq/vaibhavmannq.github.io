/**
 * Builds Coast with BASE=/coast/ and copies the build into a checkout of the `coast` repository, whose `main` is the
 * live site. It never commits and never pushes: that stays a separate step, done by hand.
 *
 *   npm run deploy:coast -- <path to the coast checkout>            shows what would change (the default)
 *   npm run deploy:coast -- <path to the coast checkout> --write    makes the change
 *
 * It stops if the target is not the top folder of a git checkout named coast (by its origin, or by its folder when it
 * has no origin), or if that checkout has uncommitted changes.
 * Removed from the target: hashed files in assets/ that the new build does not have. Anything else the build does not
 * have (README.md, .nojekyll, a retired world file) is left alone; unexpected ones are listed.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = '/coast/';
/** The target's own files: never removed, never reported as left over. */
const KEEP = new Set(['README.md', 'THIRD_PARTY.txt', '.nojekyll']);
/** Vite's names: assets/<name>-<8 characters>.<js or css> */
const HASHED = /^assets\/.+-[\w-]{8}\.(js|css)$/;

function stop(message) {
  console.error(`Stopped: ${message}`);
  process.exit(1);
}

function git(cwd, ...args) {
  const run = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });
  return run.status === 0 ? run.stdout.trim() : null;
}

/** Every file under `dir`, as paths with forward slashes, .git left out. */
function filesIn(dir, prefix = '') {
  const found = [];
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    if (entry.name === '.git') continue;
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) found.push(...filesIn(dir, path));
    else found.push(path);
  }
  return found.sort();
}

const size = (dir, paths) => paths.reduce((sum, p) => sum + statSync(join(dir, p)).size, 0);
const same = (a, b) => statSync(a).size === statSync(b).size && readFileSync(a).equals(readFileSync(b));

function checkTarget(path) {
  if (!existsSync(path) || !statSync(path).isDirectory()) stop(`${path} is not a folder.`);
  const target = realpathSync(path);
  const top = git(target, 'rev-parse', '--show-toplevel');
  if (!top || realpathSync(top) !== target) stop(`${path} is not the top folder of a git checkout.`);
  const origin = git(target, 'remote', 'get-url', 'origin');
  const name = origin
    ? origin
        .replace(/[\\/]+$/, '')
        .replace(/\.git$/, '')
        .split(/[\\/:]/)
        .pop()
    : basename(target);
  if (name !== 'coast') stop(`${path} is a checkout of "${name}", not of "coast".`);
  const status = git(target, 'status', '--porcelain');
  if (status === null) stop(`git status failed in ${path}.`);
  if (status) stop(`${path} has uncommitted changes. Commit or undo them first:\n${status}`);
  return target;
}

function build(outDir) {
  const node = (args) => {
    const run = spawnSync(process.execPath, args, {
      cwd: ROOT,
      stdio: 'inherit',
      env: { ...process.env, BASE },
    });
    if (run.status !== 0) stop('the build failed. Nothing was changed.');
  };
  const tsc = join('node_modules', 'typescript', 'bin', 'tsc');
  node([tsc, '--noEmit']);
  node([tsc, '--noEmit', '-p', 'tsconfig.node.json']);
  node([join('node_modules', 'vite', 'bin', 'vite.js'), 'build', '--outDir', outDir, '--emptyOutDir']);
  if (!readFileSync(join(outDir, 'index.html'), 'utf8').includes(`${BASE}assets/`))
    stop(`the built page does not load its files from ${BASE}. Nothing was changed.`);
}

function list(title, dir, paths) {
  console.log(`\n${title}: ${paths.length}${paths.length ? ` (${(size(dir, paths) / 1e6).toFixed(2)} MB)` : ''}`);
  for (const p of paths) console.log(`  ${p}`);
}

const args = process.argv.slice(2);
const write = args.includes('--write');
const unknown = args.filter((a) => a.startsWith('-') && a !== '--write');
const paths = args.filter((a) => !a.startsWith('-'));
if (unknown.length || paths.length !== 1)
  stop('give the path to the coast checkout, and --write to change it.\n  npm run deploy:coast -- ../coast [--write]');

const target = checkTarget(resolve(paths[0]));
const out = mkdtempSync(join(tmpdir(), 'coast-build-'));
process.on('exit', () => rmSync(out, { recursive: true, force: true }));
build(out);

const built = filesIn(out).filter((p) => p !== 'README.md' && p !== '.nojekyll');
const there = filesIn(target);
const has = new Set(there);
const inBuild = new Set(built);
const added = built.filter((p) => !has.has(p));
const changed = built.filter((p) => has.has(p) && !same(join(out, p), join(target, p)));
const extra = there.filter((p) => !inBuild.has(p) && !KEEP.has(p));
const removed = extra.filter((p) => HASHED.test(p));
const left = extra.filter((p) => !HASHED.test(p));

const dirty = git(ROOT, 'status', '--porcelain') ? ', with uncommitted changes' : '';
console.log(`\nBuilt from ${git(ROOT, 'rev-parse', '--short', 'HEAD') ?? 'an unknown commit'}${dirty}.`);
list('New', out, added);
list('Changed', out, changed);
list('Removed (old hashed assets)', target, removed);
if (left.length) list('Not in the build, left alone', target, left);

if (!added.length && !changed.length && !removed.length) {
  console.log('\nThe checkout already matches this build.');
} else if (!write) {
  console.log('\nDry run: nothing was changed. Add --write to make these changes.');
} else {
  // index.html last, so an interrupted copy never points at a file that is not there yet
  const copies = [...added, ...changed].sort((a, b) => Number(a === 'index.html') - Number(b === 'index.html'));
  for (const p of copies) cpSync(join(out, p), join(target, p));
  for (const p of removed) rmSync(join(target, p));
  console.log(
    `\nDone in ${target}. Nothing was committed or pushed: look at it with git status, then do that yourself.`,
  );
}
