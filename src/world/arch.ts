import {
  atan,
  attribute,
  cameraPosition,
  dot,
  Fn,
  float,
  fwidth,
  If,
  mix,
  normalize,
  normalWorld,
  positionWorld,
  pow,
  saturate,
  sin,
  smoothstep,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { expectBytes } from '../assets/loader';
import type { ArchMeta } from '../assets/manifest';
import { BLUE_SILHOUETTE, NIGHT_WALL_LOOK } from '../journey/hours';
import type { FrameState } from '../journey/timeline';
import { STOP_IDS } from '../journey/types';
import { ARCH_SEEN_FROM, ARCH_SEEN_ON } from './headland';
import { noise3 } from './noise';
import type { WorldPart } from './part';
import { type FreshWater, seaWetNode, tideBands } from './rock';
import { type RockLit, rockLit } from './rockLit';
import { mixSurface, surfaceAt, surfaces, toViewNormal, W2 } from './surface';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

export interface ArchParts {
  /** Coast axes (x east, y north, z up), metres, around the arch's origin (meta x, y) at sea level. */
  position: Float32Array;
  index: Uint32Array;
  /** The share of the sky each vertex sees (baked in Blender: 0 deep in the opening's corners, 1 on the crown). */
  light: Float32Array;
  /** How much moss can grow at each vertex, 0..1 (baked: the crowns and the upper faces just below them). */
  moss: Float32Array;
  /**
   * Where each vertex's basalt column stands on the horizontal plane (coast x, y around the origin): the point less
   * the wall's drift with height, so a column runs up a leaning or bulging wall (export_parts.py `column_coords`).
   */
  column: Float32Array;
}

/** Reads arch.bin (layout: tools/world/blender/export_parts.py `export_arch`). */
export function decodeArch(buf: ArrayBuffer, meta: ArchMeta): ArchParts {
  const n = meta.verts;
  expectBytes(meta.file, buf.byteLength, n * 12 + meta.tris * 3 * meta.indexBytes);
  const raw = new Int16Array(buf, 0, n * 3);
  const position = Float32Array.from(raw, (q) => q / meta.scale);
  let at = n * 6;
  const column = Float32Array.from(new Int16Array(buf, at, n * 2), (q) => q / meta.scale);
  at += n * 4;
  const light = Float32Array.from(new Uint8Array(buf, at, n), (q) => q / 255);
  at += n;
  const moss = Float32Array.from(new Uint8Array(buf, at, n), (q) => q / 255);
  at += n;
  at += (4 - (at % 4)) % 4;
  const count = meta.tris * 3;
  const bytes = buf.slice(at, at + count * meta.indexBytes);
  const index = meta.indexBytes === 2 ? Uint32Array.from(new Uint16Array(bytes)) : new Uint32Array(bytes);
  return { position, index, light, moss, column };
}

export { ARCH_SEEN_FROM, ARCH_SEEN_ON };

export function archInPlay(state: FrameState): boolean {
  const a = STOP_IDS[state.a];
  const b = STOP_IDS[state.b];
  if (!a || !b) return false;
  return state.kind === 'stop' ? ARCH_SEEN_FROM.has(a) : ARCH_SEEN_ON.has(`${a}>${b}`);
}

/**
 * Basalt as owner photo cliffs-and-columns 1 (Gatklettur) shows it: near-black grey columns, ochre lichen in patches
 * on the sides, green moss only on the tops. Linear albedo; the photo's grade is teal, so these are its ratios (moss
 * about three times the rock's green, lichen about twice the rock's red), not its pixels.
 */
const BASALT: [number, number, number] = [0.2, 0.19, 0.205];
/** The aurora's light on rock at Night, linear (tuned against owner aurora 1, 6 and the brief's "walls take its green"). */
const AURORA_GREEN: [number, number, number] = [0.003, 0.016, 0.01];
const LICHEN: [number, number, number] = [0.26, 0.2, 0.08];
// s40 (the Sunrise render: dark olive moss on brown rock; ours read lime under a low sun): darker, less saturated
const MOSS: [number, number, number] = [0.07, 0.1, 0.035];
/** The key light's parts the rock's rim reads (light.ts LightUniforms). */
export interface RimKey {
  keyDir: Node<'vec3'>;
  keyColor: Node<'vec3'>;
  keyStrength: Node<'float'>;
  moonStrength: Node<'float'>;
  baked: { shadowCheap: Node<'float'> };
  /** 0..1: Blue hour's silhouettes (light.ts; hours.ts SILHOUETTE); absent, the rock never darkens for it */
  silhouette?: Node<'float'>;
  /** 0..1: Night's walls as dark rock (light.ts; hours.ts NIGHT_WALLS); absent, the rock keeps today's look */
  nightWalls?: Node<'float'>;
  /** `?lit`: the light that gives the rock form (rockLit.ts); absent, nothing of it is built */
  lit?: RockLit;
}

/**
 * Blue hour's silhouettes (s36, Task 19d; hours.ts SILHOUETTE, `?bh=`): at weight 1 the rock keeps this share of its
 * albedo (so of the sky's fill and the bounce light on it), and this share of the distance fog on rock nearer than
 * `SIL_FOG_NEAR` m (all of it again by `SIL_FOG_FAR`, so far things still fade). The arch stands 162-198 m out, the stacks
 * 187-347 m (stacks.bin, from the Blue hour camera).
 */
const SIL_ALBEDO = 0.25;
const SIL_FOG = 0.3;
const SIL_FOG_NEAR = 400;
const SIL_FOG_FAR = 700;
/**
 * The rim of last light (the Blue hour render: a faint warm edge on the arch's and stacks' sides toward the glow, the
 * sun 3-6° under the horizon at azimuth -69°, which the key light's direction points at while its strength is 0):
 * view-grazing faces (Fresnel-like, pow 4) × turned toward the glow's azimuth × the rock seen toward the glow. Rose,
 * emissive, linear, before the exposure.
 */
const SIL_RIM: [number, number, number] = [1.0, 0.56, 0.5];
const SIL_RIM_GAIN = 0.3;

/** In a uniform branch: the rock's colour at Blue hour (other hours pay one compare). */
const silhouetteAlbedo = Fn(([c, w, k]: [V3, F, F]) => {
  const o = vec3(c).toVar();
  If(w.greaterThan(0.001), () => {
    o.mulAssign(float(1).sub(w.mul(k).mul(1 - SIL_ALBEDO)));
  });
  return o;
});

/** In a uniform branch: the rim of last light on rock toward the glow (keyDir: toward the set sun). */
const silhouetteRim = Fn(([w, keyDir, gain]: [F, V3, F]) => {
  const o = vec3(0).toVar();
  If(w.greaterThan(0.001), () => {
    const toPoint = normalize(positionWorld.sub(cameraPosition));
    const sun = normalize(vec3(keyDir.x, 0.12, keyDir.z));
    const behind = pow(
      saturate(dot(normalize(vec3(toPoint.x, 0, toPoint.z)), normalize(vec3(keyDir.x, 0, keyDir.z)))),
      2.0,
    );
    const edge = pow(float(1).sub(dot(normalWorld, toPoint.negate()).abs()), 4.0);
    const facing = smoothstep(-0.25, 0.3, dot(normalWorld, sun));
    o.assign(vec3(...SIL_RIM).mul(edge.mul(facing).mul(behind).mul(w).mul(gain)));
  });
  return o;
});

/** In a uniform branch: hands back part of the scene fog on near rock at Blue hour (mix is linear: f × (1 − t)). */
const silhouetteFog = Fn(([fogged, lit, w, k]: [V4, V4, F, F]) => {
  const o = vec4(fogged).toVar();
  If(w.greaterThan(0.001), () => {
    const near = float(1).sub(smoothstep(SIL_FOG_NEAR, SIL_FOG_FAR, positionWorld.sub(cameraPosition).length()));
    o.assign(
      mix(
        fogged,
        lit,
        w
          .mul(k)
          .mul(near)
          .mul(1 - SIL_FOG),
      ),
    );
  });
  return o;
});
/**
 * Night's walls (s37, Task 20b; hours.ts NIGHT_WALLS, `?nw=`). The render's wall is sRGB ~(30, 25, 21): this brown at
 * luminance 1 (linear), which dry rock's lit colour takes at its own brightness x `dark`; NW_TINT of it, so dry faces
 * keep a little of the aurora's green. Moss keeps its green only on the tops (the tier line, the rim) and in the line
 * low at the water (z metres over the lagoon), where the aurora's light on it is olive (the render's (47, 57, 39)).
 */
const NW_BROWN: [number, number, number] = [1.27, 0.95, 0.73];
const NW_TINT = 0.85;
/** the moss line: full from NW_LINE[0] to NW_LINE[1] m over the water, gone by NW_LINE[2] */
const NW_LINE = [-0.3, 0.6, 2.6, 4.6] as const;
/** how much of the line keeps its own colour (the rest is re-toned as dry rock) */
const NW_LINE_KEEP = 0.9;
/** the aurora's light on the moss line, linear, before the exposure (x the aurora and `?nw=,,,moss`) */
const NW_LINE_GLOW: [number, number, number] = [0.01, 0.015, 0.005];
/** soft horizontal bands: two periods (m), and a slow wander round the bowl so they never read as ruled lines */
const NW_BAND = [5.5, 2.3] as const;
/**
 * Fewer verticals at distance: the prisms' own tones and joints (one cell per prism on the bowl, so a barcode at
 * range) fade toward an even wall from NW_FADE[0] to NW_FADE[1] m, or where a column is under ~4 px (fwidth), by
 * NW_FADE_K; the drums' horizontal cuts stay.
 */
const NW_FADE = [18, 60] as const;
const NW_FADE_K = 0.75;

/** The moss line low at the water (Night's walls). */
const nightLine = (z: F): F =>
  smoothstep(NW_LINE[0], NW_LINE[1], z).mul(float(1).sub(smoothstep(NW_LINE[2], NW_LINE[3], z))) as F;

/** In a uniform branch: the prisms' tones and joints faded toward an even wall at range (Night only). */
const nightVerticals = Fn(([v, px, w]: [F, F, F]) => {
  const o = float(v).toVar();
  If(w.greaterThan(0.001), () => {
    const range = positionWorld.sub(cameraPosition).length();
    const far = smoothstep(NW_FADE[0], NW_FADE[1], range).max(smoothstep(0.08, 0.3, px));
    o.assign(mix(v, float(1), far.mul(w).mul(NW_FADE_K)));
  });
  return o;
});

/** In a uniform branch: the aurora's olive light on the moss line low at the water (Night only). */
const nightLineGlow = Fn(([w, aurora, dry, gain]: [F, F, F, F]) => {
  const o = vec3(0).toVar();
  If(w.greaterThan(0.001), () => {
    const line = nightLine(positionWorld.y);
    // more where the moss grows, a little on the bare wet rock between
    const mossy = float(1).sub(dry).mul(0.6).add(0.4);
    o.assign(vec3(...NW_LINE_GLOW).mul(line.mul(mossy).mul(aurora).mul(w).mul(gain)));
  });
  return o;
});

/**
 * In a uniform branch, on the lit colour before the fog (Night only): dry rock re-toned to the render's dark brown at
 * its own brightness x `dark`, in soft horizontal bands; moss on the tops and the line at the water keep their colour.
 */
const nightTone = Fn(([lit, dry, w, dark, band]: [V4, F, F, F, F]) => {
  const o = vec4(lit).toVar();
  If(w.greaterThan(0.001), () => {
    const z = positionWorld.y;
    const top = smoothstep(0.55, 0.8, normalWorld.y);
    const keep = float(1).sub(dry).mul(top).max(nightLine(z).mul(NW_LINE_KEEP));
    const share = float(1).sub(keep).mul(NW_TINT).mul(w);
    const wander = sin(positionWorld.x.mul(0.06).add(0.4))
      .mul(1.2)
      .add(sin(positionWorld.z.mul(0.045).add(1.1)).mul(0.9));
    const bands = sin(z.mul((2 * Math.PI) / NW_BAND[0]).add(wander))
      .mul(0.65)
      .add(sin(z.mul((2 * Math.PI) / NW_BAND[1]).add(wander.mul(1.3).add(1.7))).mul(0.35))
      .mul(band)
      .add(1);
    const l = dot(lit.rgb, vec3(0.2126, 0.7152, 0.0722));
    const toned = vec3(...NW_BROWN).mul(l.mul(dark).mul(bands));
    o.assign(vec4(mix(lit.rgb, toned, share), lit.a));
  });
  return o;
});
/** How bright the rim is against the albedo it lights (by eye at Golden and Sunrise, s30). */
const RIM_GAIN = 1.6;
/** The darkest a vertex gets from its baked sky share: rock in the deepest corner still shows (spec §9.6). */
const SHADE_FLOOR = 0.25;
/**
 * The wet sheen just over the waterline (Task 19g round 2), only on rock whose `moss` is below zero (Blue hour's near
 * rocks): a thin band, darker and glossier. Every other rock's moss is 0..1, so its colour and roughness are unchanged.
 */
const WET_SHEEN = { from: -0.02, to: 0.14, dark: 0.35, rough: 0.28 } as const;
/**
 * Column width, metres. Real basalt columns are 0.3-1 m across (reference-landforms §2) on arches a few tens of metres
 * high; this arch is about three times Gatklettur's size, so its columns are drawn at the photo's proportion.
 */
const COLUMN = 1.8;
/**
 * Owner cliffs-and-columns 1: columns show through light. Each column's brightness differs by up to ±15 %, each of
 * its six faces by up to ±20 % more (faces turned to or from the light); the joint between columns is a narrow step
 * 30 % darker, never black; drums are cut across every 2-4.5 m (about half the joints open), 15 % darker.
 */
const COLUMN_SHADE = 0.3;
const FACET_SHADE = 0.4;
const JOINT_DARK = 0.3;
const DRUM_DARK = 0.15;

/** A hash of a 2D point into 0..1 (Dave Hoskins' hash12: no sine, so it holds in single precision far from 0). */
const hash12 = (p: V2): F => {
  const a = vec3(p.x, p.y, p.x).mul(0.1031).fract();
  const b = a.add(a.dot(a.yzx.add(33.33)));
  return b.x.add(b.y).mul(b.z).fract() as F;
};

/**
 * The column under a point: a jittered cell pattern across the horizontal plane (one 3 x 3 search). Returns the
 * distance to the cell's edge (cell units), the cell's hash, and the point's offset from the cell's centre.
 */
const columnCell = Fn(([p]: [V2]) => {
  const g = p.floor();
  const f1 = float(8).toVar();
  const f2 = float(8).toVar();
  const id = vec2(0).toVar();
  const rel = vec2(0).toVar();
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++) {
      const c = g.add(vec2(dx, dy));
      const jitter = vec2(hash12(c), hash12(c.add(17.17)))
        .sub(0.5)
        .mul(0.7);
      const r = p.sub(c.add(0.5).add(jitter));
      const d = r.length();
      If(d.lessThan(f1), () => {
        f2.assign(f1);
        f1.assign(d);
        id.assign(c);
        rel.assign(r);
      }).ElseIf(d.lessThan(f2), () => {
        f2.assign(d);
      });
    }
  return vec4(f2.sub(f1), hash12(id), rel);
});

/**
 * The coast's rock material, shared by every rock part (the arch, the stacks): one shader. Each vertex
 * carries `light`, its baked share of the sky, and `moss`, how much moss can grow there (baked: a cap on each crown
 * spilling a few metres down the upper faces, none in the spray). Everything that varies slowly is worked out per
 * vertex (s09 rule): the mottle, the lichen patches, the moss's patches. Per pixel only the columns, which must stay
 * sharp at any mesh size: one cell search across the horizontal plane gives each column its shade, each of its faces
 * a shade of its own, a narrow joint, and drums cut across (owner cliffs-and-columns 1).
 */
export function createRockMaterial(
  fresh?: FreshWater,
  aurora?: Node<'float'>,
  /** the sky's share from the baked light (Task 11) */
  ao?: Node<'float'>,
  /** the key light, for the rim a low sun draws round a rock seen against it (Task 11b) */
  key?: RimKey,
): MeshStandardNodeMaterial {
  const vs = <T extends Node>(n: T): T => varying(n) as unknown as T;
  const wxy = vec2(positionWorld.x, positionWorld.z.negate());
  const z = positionWorld.y;
  const p3 = vec3(wxy, z);
  const mottle = noise3(p3.mul(0.3)).mul(0.5).add(0.5);
  const patches = noise3(p3.mul(0.07).add(3.1))
    .mul(0.35)
    .add(noise3(p3.mul(0.19).add(7.7)).mul(0.15))
    .add(0.5);
  const up = normalWorld.y;
  const lichen = smoothstep(0.56, 0.68, patches)
    .mul(smoothstep(3, 8, z))
    .mul(float(1).sub(up.abs()))
    .mul(0.75);
  const grow = attribute('moss', 'float');
  const sheen = saturate(grow.negate())
    .mul(smoothstep(WET_SHEEN.from - 0.03, WET_SHEEN.from, z))
    .mul(smoothstep(WET_SHEEN.to, WET_SHEEN.to - 0.06, z));
  const moss = smoothstep(0.2, 0.45, grow.mul(patches.mul(1.6).add(up.max(0).mul(0.6))));
  const rock = mix(vec3(...BASALT).mul(mottle.mul(0.5).add(0.75)), vec3(...LICHEN), lichen);
  const shade = float(SHADE_FLOOR).add(float(1 - SHADE_FLOOR).mul(attribute('light', 'float')));
  const base = vs(mix(rock, vec3(...MOSS).mul(patches.add(0.6)), moss).mul(shade) as V3);
  const dry = vs(float(1).sub(moss) as F); // bare rock's share: moss is never banded or columned
  const wall = vs(
    float(1)
      .sub(smoothstep(0.5, 0.8, up.abs()))
      .mul(dry) as F,
  );
  // per pixel: the columns
  // The pattern follows the wall up its slope (the baked `column` coordinate, coast x, y); a small lean with height
  // keeps the columns from reading as built.
  const onWall = attribute('column', 'vec2');
  const at = vec2(onWall.x.add(z.mul(0.04)), onWall.y.sub(z.mul(0.03))).div(COLUMN);
  const cell = columnCell(at);
  const edge = cell.x;
  const h = cell.y;
  const facet = atan(cell.w, cell.z)
    .div(Math.PI / 3)
    .add(h.mul(6))
    .floor();
  const facetShade = hash12(vec2(h.mul(97.0), facet))
    .sub(0.5)
    .mul(FACET_SHADE);
  const columnShade = h.sub(0.5).mul(COLUMN_SHADE);
  const px = fwidth(at.x).max(fwidth(at.y));
  const joint = float(1).sub(smoothstep(px.mul(0.5), px.mul(0.5).add(0.05), edge));
  const drumLen = h.mul(2.5).add(2);
  const u = z.add(h.mul(13.7)).div(drumLen);
  const toCut = u.sub(u.round()).abs().mul(drumLen); // metres from the nearest cut
  const zpx = fwidth(z);
  const open = hash12(vec2(h.mul(53.0), u.round()))
    .greaterThan(0.5)
    .select(float(1), float(0));
  const drum = float(1)
    .sub(smoothstep(zpx, zpx.add(0.07), toCut))
    .mul(open)
    .mul(smoothstep(0.4, 0.15, zpx)); // fades where a cut would be under a pixel (no shimmer far away)
  const nw = key?.nightWalls;
  const night = nw && NIGHT_WALL_LOOK.strength > 0 ? nw : undefined;
  const vertical = float(1)
    .add(columnShade)
    .add(facetShade)
    .mul(float(1).sub(joint.mul(JOINT_DARK)));
  // Night's walls (s37, Task 20b): the prisms' tones and joints fade at range, in their own uniform branch
  const light = (night ? nightVerticals(vertical, px, night) : vertical).mul(float(1).sub(drum.mul(DRUM_DARK)));
  const material = new MeshStandardNodeMaterial();
  if (ao) material.aoNode = ao;
  // tide bands at the waterline (rock.ts, ruling R2: the arch and the stacks too); moss is never banded
  const color = base
    .mul(mix(float(1), light, wall))
    .mul(tideBands(z, up, dry.mul(seaWetNode(wxy, fresh))))
    .mul(float(1).sub(sheen.mul(WET_SHEEN.dark)));
  const sil = key?.silhouette;
  const silDark = float(BLUE_SILHOUETTE.dark);
  // Blue hour's silhouettes (s36, Task 19d): darker rock, in its own uniform branch
  material.colorNode = sil && BLUE_SILHOUETTE.dark > 0 ? silhouetteAlbedo(color, sil, silDark) : color;
  // Under an aurora the rock takes its green (plan M5 Task 3; book §5 "it lights the land"; owner aurora 1, 6): mostly
  // the moss and the wet rock low down and in the spray, in proportion to the sky the face sees; none in hours
  // without an aurora (the uniform is 0 there).
  let glow: V3 = vec3(0);
  if (aurora) {
    const wetLow = smoothstep(6, 0, z).mul(dry);
    const catchGreen = moss.mul(0.7).add(wetLow.mul(0.35)).add(0.12);
    glow = vec3(...AURORA_GREEN)
      .mul(aurora)
      .mul(catchGreen)
      .mul(attribute('light', 'float')) as V3;
    // Night's walls (s37, Task 20b): the aurora's olive light on the moss line low at the water
    if (night) glow = glow.add(nightLineGlow(night, aurora, dry, float(NIGHT_WALL_LOOK.moss))) as V3;
  }
  // The rim (plan world-to-100 Task 11b, C5): a rock seen against a low sun shows a thin bright edge where its faces
  // turn side-on to the eye and the light grazes them (reference book §8 backlight; the Golden and Sunrise renders'
  // headlands). Only where the baked light says the sun reaches; a moon's rim is faint (its hours stay grey).
  if (key) {
    const toPoint = normalize(positionWorld.sub(cameraPosition));
    const behind = pow(saturate(dot(toPoint, key.keyDir)), 2.0);
    const edge = pow(float(1).sub(dot(normalWorld, toPoint.negate()).abs()), 3.0);
    const grazing = smoothstep(-0.2, 0.25, dot(normalWorld, key.keyDir));
    const moonDim = float(1).sub(smoothstep(0.0, 4.0, key.moonStrength).mul(0.8));
    glow = glow.add(
      key.keyColor
        .mul(key.keyStrength)
        .mul(behind.mul(edge).mul(grazing).mul(key.baked.shadowCheap).mul(moonDim))
        .mul(base)
        .mul(RIM_GAIN),
    ) as V3;
    // Blue hour's rim of last light toward the glow (s36, Task 19d): no sun to draw the rim above, so its own term
    if (sil && BLUE_SILHOUETTE.rim > 0)
      glow = glow.add(silhouetteRim(sil, key.keyDir, float(SIL_RIM_GAIN * BLUE_SILHOUETTE.rim))) as V3;
    if (key.lit)
      glow = glow.add(rockLit(key.lit, color as V3, vs(shade as F), { facet, hash: h as F, wall, px: px as F })) as V3;
  }
  if (aurora || key) material.emissiveNode = glow;
  // Blue hour's silhouettes: less of the scene's distance fog on near rock (the fog is the scene's, boot.ts; the
  // material's own hook hands part of it back, so every other part's fog is untouched). Night's walls (s37, Task 20b):
  // the lit colour re-toned before the fog, in the same hook (the lights are the scene's, so the tone is set after them)
  const silOn = sil !== undefined && BLUE_SILHOUETTE.dark > 0;
  if (silOn || night) {
    const sceneFog = material.setupFog.bind(material);
    const dark = float(NIGHT_WALL_LOOK.dark);
    const band = float(NIGHT_WALL_LOOK.band);
    material.setupFog = (builder, outputNode) => {
      const lit = night ? (nightTone(outputNode as V4, dry, night, dark, band) as unknown as Node) : outputNode;
      const fogged = sceneFog(builder, lit);
      if (!silOn || !sil || fogged === lit) return fogged;
      return silhouetteFog(fogged as V4, lit as V4, sil, silDark);
    };
  }
  material.roughnessNode = float(0.9).sub(sheen.mul(0.9 - WET_SHEEN.rough));
  material.metalnessNode = float(0);
  // s44, audit item 2 (`?w2=1`): scanned sea rock and moss over the columns: real grain, pits and lichen in the light
  const sf = W2 ? surfaces() : null;
  if (sf) {
    const s = mixSurface(surfaceAt(sf.rock, 2.6), surfaceAt(sf.moss, 2.2), moss);
    material.colorNode = (material.colorNode as V3).mul(s.albedo);
    material.normalNode = toViewNormal(s.normal);
    material.roughnessNode = mix(material.roughnessNode as F, s.rough, 0.6)
      .sub(sheen.mul(0.3))
      .max(0.05);
    material.aoNode = ao ? ao.mul(s.ao) : s.ao;
  }
  return material;
}

/**
 * A rock part's mesh from its decoded file (arch.bin, stacks.bin): coast axes around `at` to three.js, the baked
 * `light`, `moss` and `column` attributes the shared rock material reads, hidden until its first update.
 */
export function rockMesh(parts: ArchParts, at: { x: number; y: number }, material: MeshStandardNodeMaterial): Mesh {
  const n = parts.position.length / 3;
  const position = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // coast (x, y, z) -> three.js (x, z, -y)
    position[i * 3] = (parts.position[i * 3] ?? 0) + at.x;
    position[i * 3 + 1] = parts.position[i * 3 + 2] ?? 0;
    position[i * 3 + 2] = -((parts.position[i * 3 + 1] ?? 0) + at.y);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('light', new BufferAttribute(parts.light, 1));
  geometry.setAttribute('moss', new BufferAttribute(parts.moss, 1));
  const column = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    column[i * 2] = (parts.column[i * 2] ?? 0) + at.x;
    column[i * 2 + 1] = (parts.column[i * 2 + 1] ?? 0) + at.y;
  }
  geometry.setAttribute('column', new BufferAttribute(column, 2));
  geometry.setIndex(new BufferAttribute(parts.index, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new Mesh(geometry, material);
  mesh.visible = false; // never drawn before its first update says it is in play
  return mesh;
}

/**
 * The lopsided basalt sea arch (owner cliffs-and-columns 1; M2.5 Task 3b), baked from coast.py's build_arch: one
 * mesh, one draw, the shared rock material, per-vertex baked light. Its legs run on below the flats, so the shallow
 * water hides the cut and no foot floats.
 */
export function createArch(
  parts: ArchParts,
  at: { x: number; y: number },
  material: MeshStandardNodeMaterial,
): WorldPart {
  const mesh = rockMesh(parts, at, material);
  return {
    object: mesh,
    update(f) {
      mesh.visible = archInPlay(f.state);
    },
    setTier() {},
    dispose() {
      mesh.geometry.dispose();
    },
  };
}
