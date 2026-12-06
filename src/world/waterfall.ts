import {
  attribute,
  cameraPosition,
  Fn,
  float,
  If,
  mix,
  normalize,
  positionGeometry,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  step,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicNodeMaterial,
  type Node,
  Vector3,
} from 'three/webgpu';
import { windVector } from '../journey/hours';
import { mulberry32 } from '../shared/random';
import { FALL_ROWS, type FallsLayout, nightFalls } from './bowl';
import type { LightUniforms } from './light';
import { fbm2, remap } from './noise';
import type { WorldPart } from './part';
import { S50_LOOK } from './projectLanterns';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/** coast.py's sheet: 40 quads down each strand (bowl.ts FALL_ROWS), 10 across. */
export const SHEET_ROWS = FALL_ROWS;
export const SHEET_COLS = 10;
export const FOAM_SEGMENTS = 32;
export const SPRAY_COUNT = 46; // SPRAY_SPLIT's sum (s22: 36 in the pool's mist, was 18)
/** The skirt of spray at the foot (M8.5 #9): quads round the landing, and up. */
export const SKIRT_SEGMENTS = 24;
export const SKIRT_RINGS = 4;
/**
 * How strongly the moon and the sky light the water. s09 look: the sheet measured (192, 204, 209) against the render's
 * (169, 180, 194), and lamp-white; the reference book (§3) says a fall at night is as bright as its light, so the gains
 * came down 12 % and the water turned grey-green (the aurora's own green arrives through `ambSky`).
 */
const MOON_GAIN = 0.19;
const SKY_GAIN = 1.24;
const WATER: [number, number, number] = [0.68, 0.76, 0.76];
/** Clear, darker water at the lip (glassy, it shows the rock behind it), before it breaks white. */
const GLASS: [number, number, number] = [0.36, 0.44, 0.45];
const G = 9.8;
/**
 * `?nf` (s37 Task 20d; owner `waterfall` 5, Abiqua: the brightest, widest white is the skirt at the foot): the skirt's
 * light over the sheet's, the sheet's from its top to its foot, the band's, and the rings' strength. Water is lit by the
 * sky and the moon only (reference book §3): the gains place the whites against each other, they add no light.
 */
const NF_SKIRT_GAIN = 1.6;
const NF_SHEET_GAIN: [number, number] = [0.8, 1.28];
const NF_BAND_GAIN = 0.85;
/** Each puff's peak opacity (they overlap: the skirt's many low ones add up brightest at the base). */
const NF_SKIRT_ALPHA = 0.36;
const NF_BAND_ALPHA = 0.1;
const NF_RING_ALPHA = 0.18;
/**
 * Round 2, per sprite class (0 the pool's mist, 1 low over the pool, 2 the skirt, 3 the band): half-width (m, seed's
 * share and base), height over width, rise over a life (m), growth over a life, lives per second (seed's share, base),
 * and the eye distances (m) inside which it fades out (the band stood as a pale shaft beside the eye).
 */
const NF_CLS = {
  size: [
    [4, 4],
    [2, 2],
    [2, 3],
    [3, 3.5],
  ],
  aspect: [0.38, 0.38, 0.72, 0.24],
  rise: [3.2, 3.2, 1.8, 0.25],
  grow: [0.6, 0.6, 0.5, 0.25],
  rate: [
    [0.05, 0.1],
    [0.05, 0.1],
    [0.04, 0.07],
    [0.03, 0.05],
  ],
  near: [
    [3, 10],
    [3, 10],
    [6, 18],
    [14, 32],
  ],
} as const;
/** The rings: metres apart, and how fast they spread (m/s; Night is force 0, so slow). */
const NF_RING_GAP = 3.4;
const NF_RING_SPEED = 0.45;
/** The foam disc's rings (pool radii); under `?nf` it reaches on to the layout's `rings`, the rings' water. */
const foamRadii = (f: FallsLayout) => (f.rings > 1 ? [0.5, 1, 1.4, 1.9, f.rings] : [0.5, 1]);

/** Spray sprites: most in the pool's mist, the rest at the strike (shoulder), low over the pool (plunge) or where the
 * upper tier lands on the ledge (old). */
export const SPRAY_SPLIT = [36, 10] as const;

/**
 * The falls as one mesh (three.js axes). `info` = (kind, a, b, c): kind 0 is a strand of the sheet (uv: across, and
 * how white the water is; a = the seconds it has fallen, b = its half-width there, c = its seed), 1 the foam on the
 * pool (uv: position in pool radii), 2 a spray sprite (a = mist index + a random share; all four corners at the
 * sprite's centre, b and c the corner: the shader spreads them toward the camera), 3 the skirt (uv: round, up).
 */
export function fallsGeometry(f: FallsLayout): BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const info: number[] = [];
  const index: number[] = [];
  // each strand: rows laid out by bowl.ts fallsLayout (the throw, the strike, the widening are in the rows)
  for (const st of f.strands) {
    const first = pos.length / 3;
    for (const row of st.rows) {
      for (let j = 0; j <= SHEET_COLS; j++) {
        const u = j / SHEET_COLS;
        const x = row.x - row.w + 2 * row.w * u;
        pos.push(x, row.z + 0.05, -(row.y + (st.tilt ?? 0) * (x - row.x)));
        uvs.push(u, row.white);
        info.push(0, row.fall, row.w, st.seed);
      }
    }
    for (let i = 0; i < SHEET_ROWS; i++)
      for (let j = 0; j < SHEET_COLS; j++) {
        const a = first + i * (SHEET_COLS + 1) + j;
        const b = a + SHEET_COLS + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  // the foam: a disc on the water, a third again as wide as deep, where the lower tier lands
  const centre = pos.length / 3;
  const pool = f.pool;
  pos.push(pool.x, 0.04, -pool.y);
  uvs.push(0, 0);
  info.push(1, 0, 0, 0);
  const radii = foamRadii(f);
  for (const r of radii)
    for (let k = 0; k < FOAM_SEGMENTS; k++) {
      const t = (k / FOAM_SEGMENTS) * 2 * Math.PI;
      pos.push(pool.x + Math.cos(t) * r * pool.r * 1.3, 0.04, -(pool.y + Math.sin(t) * r * pool.r));
      uvs.push(Math.cos(t) * r, Math.sin(t) * r);
      info.push(1, 0, 0, 0);
    }
  for (let k = 0; k < FOAM_SEGMENTS; k++) {
    const k1 = (k + 1) % FOAM_SEGMENTS;
    index.push(centre, centre + 1 + k, centre + 1 + k1);
    for (let ring = 1; ring < radii.length; ring++) {
      const inner = centre + 1 + (ring - 1) * FOAM_SEGMENTS;
      const outer = inner + FOAM_SEGMENTS;
      index.push(inner + k, outer + k, inner + k1, inner + k1, outer + k, outer + k1);
    }
  }
  // the spray: soft sprites in each mist's box, densest where the water lands
  const random = mulberry32(83);
  f.mists.forEach((m, mi) => {
    for (let k = 0; k < (SPRAY_SPLIT[mi] ?? 0); k++) {
      const first = pos.length / 3;
      const x = m.x + (random() + random() - 1) * m.w;
      const y = m.y + (random() - 0.5) * m.d;
      const z = m.z + random() * 1.2;
      const seed = mi + random() * 0.999;
      for (const [cx, cy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        pos.push(x, z, -y);
        uvs.push(cx * 0.5 + 0.5, cy * 0.5 + 0.5);
        info.push(2, seed, cx, cy);
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  });
  // `?nf`: the skirt's and the band's puffs, the same sprites (a = class + a random share)
  const pr = mulberry32(97);
  for (const pf of f.puffs) {
    const first = pos.length / 3;
    const seed = pf.cls + pr() * 0.999;
    for (const [cx, cy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      pos.push(pf.x, pf.z, -pf.y);
      uvs.push(cx * 0.5 + 0.5, cy * 0.5 + 0.5);
      info.push(2, seed, cx, cy);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  // the skirt: a curtain of spray round the landing, opening toward the lagoon, wider as it rises
  const sk = f.skirt;
  if (sk) {
    const first = pos.length / 3;
    for (let r = 0; r <= SKIRT_RINGS; r++) {
      const v = r / SKIRT_RINGS;
      const rad = sk.r0 + (sk.r1 - sk.r0) * v;
      for (let k = 0; k <= SKIRT_SEGMENTS; k++) {
        const u = k / SKIRT_SEGMENTS;
        const a = -Math.PI / 2 + (u - 0.5) * 3.5; // ±100° about the lagoon's side (south)
        pos.push(sk.x + Math.cos(a) * rad, v * sk.h, -(sk.y + Math.sin(a) * rad * 0.75));
        uvs.push(u, v);
        info.push(3, 0, 0, 0);
      }
    }
    for (let r = 0; r < SKIRT_RINGS; r++)
      for (let k = 0; k < SKIRT_SEGMENTS; k++) {
        const a = first + r * (SKIRT_SEGMENTS + 1) + k;
        const b = a + SKIRT_SEGMENTS + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  g.setAttribute('info', new BufferAttribute(new Float32Array(info), 4));
  g.setIndex(index);
  return g;
}

/**
 * The waterfall into the lagoon (spec §9.9): a sheet of streaks falling at the speed water falls (two layers of
 * noise, a coarse slow one and a fine fast one, in thick streams with veils between), foam churning where it lands,
 * mist drifting up. Lit by the moon and the sky, never by itself. The lagoon's mirror pass draws it too.
 */
export function createWaterfall(f: FallsLayout, u: LightUniforms): WorldPart {
  const clock = uniform(0);
  /** The one wind, three.js axes, metres per second (reference book §2: the mist drifts with it). */
  const wind = uniform(new Vector3());
  const info = attribute('info', 'vec4');
  const kind = info.x;
  // a spray sprite's own random share; its mist (0 the pool, 1 the ledge) sizes it
  const seed = info.y.fract();
  const mistScale = float(1).sub(info.y.floor().mul(0.5));
  const isSkirt = step(2.5, kind);
  const isSpray = step(1.5, kind).mul(float(1).sub(isSkirt));
  const isFoam = step(0.5, kind).mul(float(1).sub(step(1.5, kind)));
  const isSheet = float(1).sub(step(0.5, kind));

  // spray: each sprite rises and fades on its own clock, and faces the camera
  const nf = nightFalls();
  // `?nf`: a value by sprite class (0 pool, 1 low, 2 skirt, 3 band)
  const cls = info.y.floor();
  const c1 = step(0.5, cls).mul(float(1).sub(step(1.5, cls)));
  const c2 = step(1.5, cls).mul(float(1).sub(step(2.5, cls)));
  const c3 = step(2.5, cls);
  const byCls = (v: readonly number[]): F =>
    float(v[0] ?? 0)
      .add(c1.mul((v[1] ?? 0) - (v[0] ?? 0)))
      .add(c2.mul((v[2] ?? 0) - (v[0] ?? 0)))
      .add(c3.mul((v[3] ?? 0) - (v[0] ?? 0)));
  const pick = (k: 0 | 1, v: readonly (readonly [number, number])[]) => byCls(v.map((p) => p[k]));
  const rate: F = f.wide ? seed.mul(pick(0, NF_CLS.rate)).add(pick(1, NF_CLS.rate)) : seed.mul(0.05).add(0.1);
  const life = clock.mul(rate).add(seed.mul(7.3)).fract();
  // (s26: 6-10 m cost the phone and laptop; the skirt carries the width)
  const size: F = f.wide ? seed.mul(pick(0, NF_CLS.size)).add(pick(1, NF_CLS.size)) : seed.mul(4).add(4).mul(mistScale);
  const toCam = cameraPosition.sub(positionLocal);
  const right = normalize(vec3(toCam.z, 0, toCam.x.negate()));
  // mist lies flat and spreads as it rises (reference book §3: it rises from the foot and drifts), 0.4 m/s
  const grow = f.wide ? life.mul(byCls(NF_CLS.grow)).add(0.7) : life.mul(0.6).add(0.7);
  const tall: F = f.wide ? byCls(NF_CLS.aspect) : float(0.38);
  const rise: F = f.wide ? byCls(NF_CLS.rise) : float(3.2);
  const spread = right
    .mul(info.z.mul(size).mul(grow))
    .add(vec3(0, 1, 0).mul(info.w.mul(size).mul(tall).add(life.mul(rise))));
  // the air carries a sprite for as long as it lives: life (0..1) over its rate gives the seconds it has drifted
  const drifted = wind.mul(life.div(rate));
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  material.name = 'waterfall.material';
  material.positionNode = positionLocal.add(spread.add(drifted).mul(isSpray));

  const across = uv().x;
  // each strand's width in metres and its seed
  const metres = across.mul(info.z.mul(2)).add(info.w.mul(3.7));
  // the sheet: streaks that move at the speed of falling water: the rows carry the seconds fallen (sqrt(2 d / g) in free
  // fall, restarted slow below a strike), so the pattern accelerates down and slows where the water lands on rock
  const fallen = info.y.sub(clock);
  const coarse = fbm2(vec2(metres.mul(0.75), fallen.mul(1.1)), 3, 0.55);
  const fine = fbm2(vec2(metres.mul(2.0).add(9), fallen.mul(2.6)), 2, 0.5);
  const streaks = remap(coarse.mul(0.65).add(fine.mul(0.35)), 0.36, 0.6, 0.3, 0.95);
  const streams = remap(fbm2(vec2(metres.mul(0.3).add(4.2), clock.mul(0.03)), 1), 0.38, 0.6, 0.75, 1);
  // ragged edges (s26 look: straight ones read as a curtain): the coarse streaks eat into each side a little (a fifth
  // made the ropes braid apart with dark gaps)
  // s50 (full size: the sheet stood as a straight-sided column; owner waterfall 2, 5, 8 fray into strands low down):
  // the sides fray more toward the foot
  const rimZ = f.strands[0]?.rows[0]?.z ?? 37;
  const lowDown = remap(positionGeometry.y.div(rimZ), 0.7, 0.1);
  const edge = S50_LOOK && f.wide ? coarse.mul(lowDown.mul(0.08).add(0.09)) : coarse.mul(0.09);
  const sides = across.sub(edge).div(0.1).clamp(0, 1).mul(edge.oneMinus().sub(across).div(0.1).clamp(0, 1));
  // The lip is glassy: one smooth sheet that breaks white over the first few metres (reference book §3); the rows say
  // how white (bowl.ts fallsLayout)
  const broken = uv().y;
  // Surges: thicker water follows thinner down the fall, a few seconds apart, travelling at the water's own speed.
  const surge = remap(fbm2(vec2(across.mul(1.3), fallen.mul(0.32)), 1), 0.3, 0.7, 0.86, 1.1);
  const sheet = streaks.mul(broken).add(float(0.7).mul(broken.oneMinus())).mul(streams).mul(sides).mul(surge);

  // the foam: churning outward from where the water lands, gone by the disc's rim
  const p = uv();
  const r = p.length();
  const out = normalize(p.add(vec2(0.0001, 0)));
  const churn = fbm2(p.mul(f.pool.r * 2).sub(out.mul(clock.mul(0.5))), 3, 0.7);
  let foam = remap(churn, 0.42, 0.6)
    .mul(remap(r, 0.95, 0.25))
    .max(remap(r, 0.3, 0.1));
  if (f.wide) {
    // `?nf`: slow rings spreading from the foot across the disc's outer water, broken by the same churn (Abiqua: the
    // water ripples away from the foot), gone by its rim; they break the sheet's column in the mirror
    const out_m = r.mul(f.pool.r);
    const wave = sin(out_m.sub(clock.mul(NF_RING_SPEED)).mul((2 * Math.PI) / NF_RING_GAP))
      .mul(0.5)
      .add(0.5)
      .pow(3);
    const rings = wave
      .mul(remap(r, 0.8, 1.15))
      .mul(remap(r, f.rings, 1.3))
      .mul(remap(churn, 0.3, 0.66))
      .mul(NF_RING_ALPHA * nf.rings);
    foam = foam.max(rings);
  }

  // the spray: a soft round puff
  const q = uv().mul(2).sub(1);
  let puff = remap(q.length(), 1, 0)
    .pow(1.5)
    .mul(sin(life.mul(Math.PI)))
    .mul(0.13);
  if (f.wide) {
    // `?nf` round 2: every puff's edge eaten by noise that climbs through it as it lives (a cloud billowing, no disc),
    // denser low in the puff; faded out near the eye (each class its own distance)
    const ero = fbm2(vec2(q.x.mul(1.3).add(seed.mul(31)), q.y.mul(1.3).sub(life.mul(1.6)).add(seed.mul(17))), 2, 0.6);
    // s50: softer edges (full size: the puffs read as cotton balls with outlines)
    const shape = (
      S50_LOOK
        ? remap(q.length().add(ero.sub(0.5).mul(1.2)), 1.05, -0.15).pow(2.0)
        : remap(q.length().add(ero.sub(0.5).mul(1.5)), 1, 0.1).pow(1.4)
    ).mul(remap(q.y, 1, -0.6, 0.55, 1));
    const eye = positionWorld.sub(cameraPosition).length();
    const near = smoothstep(pick(0, NF_CLS.near), pick(1, NF_CLS.near), eye);
    const peak = byCls([0.13, 0.13, NF_SKIRT_ALPHA * nf.skirt, NF_BAND_ALPHA * nf.band]);
    puff = shape
      .mul(sin(life.mul(Math.PI)))
      .mul(peak)
      .mul(near)
      // s50: the softer puffs carry less light each; the skirt stays the frame's brightest white (Abiqua)
      .mul(S50_LOOK ? byCls([1.3, 1.3, 1.9, 1.2]) : float(1));
  }

  // the skirt: spray rising slowly from the foot (force 0: ~0.4 m/s), densest low and in the middle
  const sv = uv().y;
  const lift = fbm2(vec2(uv().x.mul(5), sv.mul(1.6).sub(clock.mul(0.05))), 2, 0.6);
  const skirt = remap(lift, 0.38, 0.72)
    .mul(sv.oneMinus().pow(1.6))
    .mul(sin(uv().x.mul(Math.PI)))
    .mul(0.34);
  const light: V3 = (u.ambSky as unknown as V3)
    .mul(SKY_GAIN)
    .add((u.keyColor as unknown as V3).mul(u.keyStrength).mul(MOON_GAIN));
  // the sheet goes from clear at the lip to white below; foam and spray are white water
  const white = isSheet.mul(broken).add(float(1).sub(isSheet));
  let color: V3 = mix(vec3(...GLASS), vec3(...WATER), white).mul(light);
  let sheetA: F = sheet;
  if (f.wide) {
    // `?nf`: brighter low than high (the water thickens and breaks whiter as it falls; Abiqua), and the skirt brighter
    // than any of the sheet: the frame's brightest white
    const rim = f.strands[0]?.rows[0]?.z ?? 37;
    const low = remap(positionGeometry.y.div(rim), 0.75, 0.05);
    // the skirt's puffs brightest at the base (their light falls off over the first 8 m up)
    const base = remap(positionWorld.y, 8, 0.5, 0.8, 1.15);
    const gain = isSheet
      .mul(mix(float(NF_SHEET_GAIN[0]), float(NF_SHEET_GAIN[1]), low))
      .add(isSpray.mul(byCls([1, 1, NF_SKIRT_GAIN, NF_BAND_GAIN])).mul(mix(float(1), base, c2)))
      .add(isFoam);
    color = color.mul(gain);
    sheetA = sheet.mul(mix(float(0.94), float(1.1), low));
  }
  // S2 (s45): each pixel works out only its own kind's noise. A pixel is one kind (sheet, foam, spray or skirt; the
  // kind is a vertex attribute, the same across a triangle), but every pixel ran all of their noise, ~14 octaves, on
  // layers of transparent spray: the falls were 7-9 ms of the laptop's Night frame. Same look.
  const shaded = Fn(() => {
    const rgb = vec3(color).toVar();
    const a = float(0).toVar();
    If(isSheet.greaterThan(0.5), () => {
      // L10 (s45, owner approved; Abiqua, Svartifoss at night): thick ropes brighter, the veils between them dimmer
      // and thinner, so the sheet reads as layers of falling water with depth, not one even grey curtain
      const rope = remap(streaks, 0.45, 0.9);
      rgb.assign(rgb.mul(mix(float(1), mix(float(0.62), float(1.35), rope), broken)));
      a.assign(sheetA.mul(mix(float(0.55), float(1.15), rope)));
    })
      .ElseIf(isFoam.greaterThan(0.5), () => {
        a.assign(foam);
      })
      .ElseIf(isSpray.greaterThan(0.5), () => {
        a.assign(puff);
      })
      .Else(() => {
        // (no curtain under `?nf`: its noise is left out of the shader)
        if (f.skirt) a.assign(skirt);
      });
    return vec4(rgb, a.clamp(0, 1));
  })();
  material.colorNode = shaded;

  const geometry = fallsGeometry(f);
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;

  return {
    object: mesh,
    update(frame) {
      clock.value = frame.timeS;
      const [wx, wy] = windVector(frame.hour.world);
      wind.value.set(wx, 0, -wy);
      mesh.visible = Math.hypot(frame.pose.position[0] - f.pool.x, frame.pose.position[2] + f.pool.y) < 2500;
    },
    setTier() {},
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
