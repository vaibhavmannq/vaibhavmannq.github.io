/**
 * Node-only: the world's solid things as coast-coordinate points, and its ground as placements read it, for the
 * flight's clearance check (plan F1 Task 2). Reads public/world as the browser does.
 *
 * In: the arch, the stacks and the cove cliffs (their meshes' vertices), the cove grove and the bowl's rim trees and
 * ledge plants (every wood and leaf-card vertex of their models, placed), the bowl's columns and the crags (points on
 * each prism's axis and round it), the far dressing's tree clumps and scrub (a line up each), Midnight's ridge tree.
 * Out: grass, flowers and the meadow's plants (the flight's height rules keep it over them: spec §7), the cave (removed).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { HeightAt } from '../../src/journey/flight';
import { SHOTS } from '../../src/journey/shots';
import { STOPS } from '../../src/journey/stops';
import type { Vec3 } from '../../src/journey/types';
import { decodeArch } from '../../src/world/arch';
import { bowlPrisms, ledgePlants, type Prism, rimTrees } from '../../src/world/bowl';
import { COVE_SEEN_FROM } from '../../src/world/cove';
import { cragPrisms } from '../../src/world/crags';
import { decodeDressing } from '../../src/world/dressing';
import { decodeGrove } from '../../src/world/grove';
import {
  createDrawnHeightSampler,
  createHeightSampler,
  createSurfaceSampler,
  type Patch,
  withPatch,
} from '../../src/world/heights';
import { ridgeHeight, TREE_AT } from '../../src/world/ridge';

const buf = (root: string, file: string): ArrayBuffer => {
  const b = readFileSync(join(root, file));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
// biome-ignore lint/suspicious/noExplicitAny: the manifest's shape is read loosely here
const manifest = (root: string): any => JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));

function samplers(root: string) {
  const m = manifest(root).base;
  const q = new Uint16Array(buf(root, 'base/heights.bin'));
  const patches: Patch[] = (m.patches ?? []).map(
    // biome-ignore lint/suspicious/noExplicitAny: manifest entry
    (p: any) => ({ q: new Uint16Array(buf(root, p.file)), meta: p }),
  );
  const heightAt = withPatch(createHeightSampler(q, m.heights), patches, createHeightSampler);
  const drawn = withPatch(createDrawnHeightSampler(q, m.heights), patches, createDrawnHeightSampler);
  const surface = withPatch(createSurfaceSampler(q, m.heights), patches, createSurfaceSampler);
  return { heightAt, drawn, surface };
}

/** The ground as the flight must clear it: the placements' ground, the drawn triangles and Midnight's ridge (boot). */
export function loadWorldHeights(root = 'public/world'): HeightAt {
  const { heightAt, drawn, surface } = samplers(root);
  const mid = SHOTS.midnight;
  const site = { x: mid.cam[0], y: mid.cam[1], ground: surface(mid.cam[0], mid.cam[1]), yaw: mid.look[0] };
  const ridge = ridgeHeight((x, y) => Math.max(surface(x, y), drawn(x, y)), site);
  return (x, y) => Math.max(heightAt(x, y), drawn(x, y), ridge(x, y));
}

/** Blender's object matrix R = Rz·Ry·Rx, then the scale (grove.ts's placement). */
function place(inst: Float32Array, i: number, p: Vec3): Vec3 {
  const o = i * 10;
  const [sx, sy, sz, rx, ry, rz] = [4, 5, 6, 7, 8, 9].map((k) => inst[o + k] as number) as number[];
  let x = p[0] * (sx as number);
  let y = p[1] * (sy as number);
  let z = p[2] * (sz as number);
  // Rx
  [y, z] = [
    y * Math.cos(rx as number) - z * Math.sin(rx as number),
    y * Math.sin(rx as number) + z * Math.cos(rx as number),
  ];
  // Ry
  [x, z] = [
    x * Math.cos(ry as number) + z * Math.sin(ry as number),
    -x * Math.sin(ry as number) + z * Math.cos(ry as number),
  ];
  // Rz
  [x, y] = [
    x * Math.cos(rz as number) - y * Math.sin(rz as number),
    x * Math.sin(rz as number) + y * Math.cos(rz as number),
  ];
  return [x + (inst[o + 1] as number), y + (inst[o + 2] as number), z + (inst[o + 3] as number)];
}

function plantPoints(inst: Float32Array, protos: ReturnType<typeof decodeGrove>['protos'], out: Vec3[]): void {
  for (let i = 0; i < inst.length / 10; i++) {
    const proto = protos[inst[i * 10] as number];
    if (!proto) continue;
    for (const arr of [proto.woodPos, proto.cardPos])
      for (let v = 0; v < arr.length; v += 3)
        out.push(place(inst, i, [arr[v] as number, arr[v + 1] as number, arr[v + 2] as number]));
  }
}

function prismPoints(prisms: readonly Prism[], out: Vec3[]): void {
  for (const p of prisms) {
    // two vectors across the axis
    const ax: Vec3 = [p.dx, p.dy, p.dz];
    const ref: Vec3 = Math.abs(p.dz) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const u: Vec3 = [ax[1] * ref[2] - ax[2] * ref[1], ax[2] * ref[0] - ax[0] * ref[2], ax[0] * ref[1] - ax[1] * ref[0]];
    const ul = Math.hypot(...u) || 1;
    const uu: Vec3 = [u[0] / ul, u[1] / ul, u[2] / ul];
    const w: Vec3 = [ax[1] * uu[2] - ax[2] * uu[1], ax[2] * uu[0] - ax[0] * uu[2], ax[0] * uu[1] - ax[1] * uu[0]];
    for (let t = 0; t <= p.length; t += 1)
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const c = Math.cos(a) * p.radius;
        const s = Math.sin(a) * p.radius;
        out.push([
          p.x + ax[0] * t + uu[0] * c + w[0] * s,
          p.y + ax[1] * t + uu[1] * c + w[1] * s,
          p.z + ax[2] * t + uu[2] * c + w[2] * s,
        ]);
      }
  }
}

/** Midnight's lone tree (ridge.ts TREE_AT): no model file here, so a column 3 m round and 10 m tall (generous). */
const RIDGE_TREE = { radius: 3, height: 10 } as const;

export function loadWorldObstacles(root = 'public/world'): Vec3[] {
  const m = manifest(root).base;
  const out: Vec3[] = [];
  for (const name of ['arch', 'stacks', 'cliffs'] as const) {
    const meta = m[name];
    if (!meta) continue;
    const parts = decodeArch(buf(root, meta.file), meta);
    const p = parts.position;
    for (let i = 0; i < p.length; i += 3)
      out.push([(p[i] as number) + meta.x, (p[i + 1] as number) + meta.y, p[i + 2] as number]);
  }
  const grove = decodeGrove(buf(root, m.grove.file), m.grove);
  plantPoints(grove.instances, grove.protos, out);
  plantPoints(new Float32Array([...rimTrees(), ...ledgePlants(bowlPrisms())]), grove.protos, out);
  prismPoints(bowlPrisms(), out);
  const { heightAt, drawn } = samplers(root);
  const sites = STOPS.filter((s) => COVE_SEEN_FROM.has(s.id)).map((s) => ({
    id: s.id,
    x: s.cam[0],
    y: s.cam[1],
    yaw: s.landscape.yaw,
  }));
  for (const [i, site] of sites.entries()) prismPoints(cragPrisms(drawn, [site], 7 + i), out);
  if (m.dressing)
    for (const d of decodeDressing(new Uint16Array(buf(root, m.dressing.file)), m.dressing, m.heights)) {
      const z0 = heightAt(d.x, d.y);
      for (let h = 0; h <= d.scale; h += 1) out.push([d.x, d.y, z0 + h]);
    }
  const tz = heightAt(TREE_AT.x, TREE_AT.y);
  for (let h = 0; h <= RIDGE_TREE.height; h += 1)
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      out.push([TREE_AT.x + Math.cos(a) * RIDGE_TREE.radius, TREE_AT.y + Math.sin(a) * RIDGE_TREE.radius, tz + h]);
    }
  return out;
}
