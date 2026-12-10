import {
  attribute,
  cameraPosition,
  cross,
  float,
  instanceIndex,
  mix,
  positionGeometry,
  select,
  sin,
  smoothstep,
  step,
  uniform,
  vec3,
} from 'three/tsl';
import { AdditiveBlending, DoubleSide, MeshBasicNodeMaterial, type Node, Vector2, Vector3 } from 'three/webgpu';
import { paperLit } from './lantern';

type N1 = Node<'float'>;

/**
 * B4 (s61, Stage B spec §3): Dusk's lanterns and Night's project lanterns as one family. Both parts build their
 * materials here from the same node graph, so they compile to the same WGSL text and three shares one GPU program and
 * pipeline per material between them (r186 caches programs by their code, `Pipelines.getForRender`); what differs
 * between the two (drift, wander, turn, bob, the float tucked under the paper, hover lift, colours, glow, the lighting
 * clock) is a uniform or a per-instance attribute. Every difference is chosen so each part computes exactly its old
 * numbers: a mix by 0 or 1, an added 0, a product with 1.
 *
 * Per instance: `inst0` = (x, z, yaw, k), `inst1` = (scale, phase, 0, 0); k is the lighting order (Dusk) or the index.
 * The water light (`water`) is one draw of up to three quads per lantern, z saying which (0 streak, 1 pool, 2 halo);
 * `style` picks Dusk's look (0: the streak and pool on one quad, a halo) or the project lanterns' (1).
 */

/** The project lanterns' paper scale against Dusk's (0.42 × 0.45 m): larger, made to be found up close. */
export const PROJECT_SCALE = 1.7;
/** The project lanterns' float tucked under the paper (xz, y), as Golden's (D61), so the paper sits on the water. */
export const FLOAT_IN = { xz: 0.78, y: 0.4 };
/** How far a hovered project lantern lifts (m). */
export const LIFT = 0.35;

export interface LanternFamilyShape {
  /** the paper's width and height (m) and the float's height (m), before each lantern's scale */
  paper: { w: number; h: number };
  fh: number;
}

export function createLanternFamily(t: N1, shape: LanternFamilyShape, name: string) {
  const { paper, fh } = shape;
  const u = {
    /** 0: Dusk's water light, 1: the project lanterns' */
    style: uniform(0),
    drift: uniform(new Vector2(0, 0)),
    /** a slow turn: rate (rad/s into the sine) and swing (rad) */
    turn: uniform(new Vector2(0.02, 0.4)),
    /** the bob: 2π·Hz and height (m) */
    bob: uniform(new Vector2(2 * Math.PI * 0.22, 0.025)),
    /** the project lanterns' slow wander (coast metres, x and three.js z) */
    wander: uniform(new Vector2(0, 0)),
    /** 1: the float tucked under the paper */
    tuck: uniform(0),
    hover: uniform(-1),
    hoverW: uniform(0),
    mine: uniform(-1),
    mineGain: uniform(0.35),
    /** the lighting clock (s since the lighting began) and the count it is spread over (max(1, n − 1)) */
    since: uniform(999),
    litDiv: uniform(1),
    lightSpan: uniform(3.5),
    flick: uniform(0),
    weight: uniform(1),
    glow: uniform(1),
    warm: uniform(new Vector3(1, 1, 1)),
    warmMine: uniform(new Vector3(1, 1, 1)),
    unlit: uniform(new Vector3(0, 0, 0)),
    floatBase: uniform(new Vector3(0, 0, 0)),
  };
  const a0 = attribute('inst0', 'vec4');
  const a1 = attribute('inst1', 'vec4');
  const part = attribute('part', 'float');
  const scale = a1.x;
  const phase = a1.y;
  const idx = float(instanceIndex);
  const isMine = float(1).sub(step(0.5, idx.sub(u.mine).abs()));
  const isHover = float(1)
    .sub(step(0.5, idx.sub(u.hover).abs()))
    .mul(u.hoverW);
  const yaw = a0.z.add(sin(t.mul(u.turn.x).add(phase)).mul(u.turn.y));
  const bob = sin(t.mul(u.bob.x).add(phase)).mul(u.bob.y);
  // the CPU twin of the wander is projectLanterns' `wander` (coast axes; three.js z = −y)
  const wx = sin(t.mul(0.05).add(phase)).mul(u.wander.x);
  const wz = sin(t.mul(0.037).add(phase.mul(1.7))).mul(u.wander.y);
  const x = a0.x.add(u.drift.x).add(wx);
  const z = a0.y.add(u.drift.y).add(wz);

  // ---- the paper on its float
  // the shape's own position: once positionNode is set, three r186 reassigns positionLocal to its result, so the
  // colour must read the attribute (s16)
  const tucked = mix(
    positionGeometry.mul(vec3(FLOAT_IN.xz, FLOAT_IN.y, FLOAT_IN.xz)),
    positionGeometry.sub(vec3(0, fh * (1 - FLOAT_IN.y), 0)),
    part,
  );
  const lp = mix(positionGeometry, tucked, u.tuck).mul(scale);
  const c = yaw.cos();
  const s = yaw.sin();
  const turned = vec3(lp.x.mul(c).sub(lp.z.mul(s)), lp.y, lp.x.mul(s).add(lp.z.mul(c)));
  const body = new MeshBasicNodeMaterial({ side: DoubleSide });
  body.name = `${name}.material`;
  body.positionNode = vec3(x, bob.add(isHover.mul(LIFT)), z).add(turned);
  const start = a0.w.div(u.litDiv).mul(u.lightSpan);
  const lit = smoothstep(start, start.add(0.5), u.since);
  const shiver = float(1).add(u.flick.mul(sin(t.mul(2 * Math.PI * 10).add(phase.mul(7)))));
  const glow = lit
    .mul(u.weight)
    .mul(shiver)
    .mul(isHover.mul(0.9).add(1))
    .mul(isMine.mul(u.mineGain).add(1))
    .mul(u.glow);
  const p = positionGeometry.sub(vec3(0, fh + paper.h / 2, 0));
  const paperCol = paperLit(p, paper.w, paper.h, glow)
    .mul(mix(u.warm, u.warmMine, isMine))
    .add(u.unlit.mul(float(1).sub(lit)));
  const floatCol = u.floatBase.add(vec3(0.2, 0.09, 0.03).mul(lit.mul(u.weight)).mul(0.25));
  body.colorNode = mix(floatCol, paperCol, part);

  // ---- the light on the water: a streak toward the eye, a pool round each, a soft halo at the paper
  const water = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  water.name = `${name}.streakMat`;
  // 1.2 cm over the sea: past ~100 m the depth buffer cannot tell them apart, so the pool would sink (s16)
  water.polygonOffset = true;
  water.polygonOffsetFactor = -2;
  water.polygonOffsetUnits = -8;
  const gx = positionGeometry.x;
  const gy = positionGeometry.y;
  const kind = positionGeometry.z;
  const isPool = step(0.5, kind).mul(step(kind, 1.5));
  const isHalo = step(1.5, kind);
  const root = vec3(x, 0.012, z);
  const toEye = vec3(cameraPosition.x.sub(root.x), 0, cameraPosition.z.sub(root.z)).normalize();
  const across = vec3(toEye.z.negate(), 0, toEye.x);
  const r = vec3(gx, gy, 0).length();

  // Dusk (style 0, s16/s35b/s36): the streak and its pool on one quad (y −0.65…1), broken into bars by the ripples;
  // a halo about twice the lantern facing the eye
  const DS = { w: 0.25, l: 1.0, pool: 0.6, poolGain: 0.4 };
  const DW = Math.max(DS.pool * 2.1, DS.w * 1.2);
  const DH = { r: 0.9, gain: 0.22 };
  const DUSK_GLOW = 2.4;
  const vp = gy.max(0);
  const duskStreakAt = root.add(across.mul(gx.mul(DW).mul(scale))).add(toEye.mul(gy.mul(DS.l).mul(scale).add(0.15)));
  const dBars = sin(
    vp
      .mul(DS.l / 0.22)
      .mul(2 * Math.PI)
      .sub(t.mul(1.3))
      .add(phase),
  )
    .mul(0.5)
    .add(0.5)
    .pow(2);
  const dSide = float(1)
    .sub(gx.abs().mul((2 * DW) / DS.w))
    .max(0)
    .pow(0.7);
  const dStreak = dBars
    .mul(0.75)
    .add(0.25)
    .mul(dSide)
    .mul(smoothstep(0.0, 0.08, gy))
    .mul(float(1).sub(vp).pow(1.6));
  // metres from the lantern's foot, on the water
  const dd = vec3(gx.mul(DW), gy.mul(DS.l).add(0.15), 0).length().div(scale);
  const dPool = float(1)
    .sub(smoothstep(0.0, DS.pool, dd))
    .pow(2)
    .mul(DS.poolGain);
  const duskLight = lit.mul(shiver).mul(isMine.mul(0.35).add(1));
  const duskStreakCol = vec3(1.0, 0.48, 0.16)
    .mul(duskLight)
    .mul(dStreak.add(dPool))
    .mul(DUSK_GLOW * 0.9); // near the paper's own brightness: at this angle the water mirrors most of it
  const dCentre = vec3(x, bob.add(fh + paper.h * 0.55), z);
  const dEye = cameraPosition.sub(dCentre).normalize();
  const dRight = cross(vec3(0, 1, 0), dEye).normalize();
  const dUp = cross(dEye, dRight);
  const duskHaloAt = dCentre
    .add(dRight.mul(gx.mul(DH.r).mul(scale)))
    .add(dUp.mul(gy.mul(DH.r).mul(scale)))
    .add(dEye.mul(0.3)); // a little toward the eye, so the paper does not cut it in half
  const duskHaloCol = vec3(1.0, 0.62, 0.32)
    .mul(duskLight)
    .mul(float(1).sub(positionGeometry.xy.length()).max(0).pow(2.2))
    .mul(DH.gain * DUSK_GLOW);

  // the project lanterns (style 1, Task 20e): a narrow broken streak, a soft round pool, a halo; all × SCALE
  const SCALE = PROJECT_SCALE;
  const GLOW = 1.05;
  const S = { w: 0.24 * SCALE, l: 1.6 * SCALE };
  const POOL = { r: 0.55 * SCALE, gain: 0.3 };
  const HALO = { r: 0.8 * SCALE, gain: 0.3 };
  const SW = S.w * 1.6; // the quad, wider than the streak so its sway never meets the edge
  const centre = vec3(x, bob.add(isHover.mul(LIFT)).add((fh * FLOAT_IN.y + paper.h * 0.55) * SCALE), z);
  const eye = cameraPosition.sub(centre).normalize();
  const hRight = cross(vec3(0, 1, 0), eye).normalize();
  const hUp = cross(eye, hRight);
  const toward = paper.w * SCALE * 0.9;
  const haloAt = centre
    .add(hRight.mul(gx.mul(HALO.r)))
    .add(hUp.mul(gy.mul(HALO.r)))
    .add(eye.mul(toward));
  const poolAt = root.add(across.mul(gx.mul(POOL.r))).add(toEye.mul(gy.mul(POOL.r)));
  const streakAt = root.add(across.mul(gx.mul(SW))).add(toEye.mul(gy.mul(S.l).sub(0.1)));
  // the paper's reflection broken by the lagoon's slow rings: uneven bars that sway a little apart, orange nearest the
  // lantern (its candle-lit foot), cream farther toward the eye (its top)
  const sway = sin(gy.mul(19).add(phase.mul(3)).add(t.mul(0.5))).mul(0.18 * S.w);
  const side = float(1)
    .sub(
      gx
        .mul(SW)
        .add(sway)
        .abs()
        .div(S.w / 2),
    )
    .max(0)
    .pow(0.8);
  const bars = sin(
    gy
      .mul((S.l / 0.2) * 2 * Math.PI)
      .sub(t.mul(0.9))
      .add(phase)
      .add(sin(gy.mul(9).add(phase)).mul(1.4)),
  )
    .mul(0.5)
    .add(0.5)
    .pow(2.5);
  const streakLight = bars
    .mul(0.85)
    .add(0.12)
    .mul(side)
    .mul(smoothstep(0.0, 0.05, gy))
    .mul(float(1).sub(gy).max(0).pow(1.5));
  const streakCol = mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.74, 0.46), gy)
    .mul(streakLight)
    .mul(GLOW * 0.75);
  // the pool: soft, round, gone before its quad's edge (s36: a square-cut pool read as a lit plate)
  const poolCol = vec3(1.0, 0.5, 0.18)
    .mul(float(1).sub(r).max(0).pow(3))
    .mul(POOL.gain * GLOW);
  // the halo fades out toward the water, where the sea's depth would cut it straight across
  const haloY = centre.y.add(hUp.y.mul(gy.mul(HALO.r))).add(eye.y.mul(toward));
  const haloCol = vec3(1.0, 0.7, 0.42)
    .mul(float(1).sub(r).max(0).pow(2.2))
    .mul(smoothstep(0.0, 0.35 * SCALE, haloY))
    .mul(HALO.gain * GLOW);
  const projectLight = u.weight.mul(isHover.mul(0.7).add(1));

  const isProject = u.style.greaterThan(0.5);
  const halo = isHalo.greaterThan(0.5);
  water.positionNode = select(
    isProject,
    select(halo, haloAt, select(isPool.greaterThan(0.5), poolAt, streakAt)),
    select(halo, duskHaloAt, duskStreakAt),
  );
  water.colorNode = select(
    isProject,
    select(halo, haloCol, select(isPool.greaterThan(0.5), poolCol, streakCol))
      .mul(projectLight)
      .mul(isMine.mul(0.3).add(1)),
    select(halo, duskHaloCol, duskStreakCol),
  );

  return { body, water, u };
}

/** The water light's quads for one lantern: z says which (0 streak, 1 pool, 2 halo); Dusk's streak quad carries its pool. */
export function waterQuads(style: 'dusk' | 'project'): number[] {
  const quad = (k: number, x0: number, x1: number, y0: number, y1: number) => [
    x0,
    y0,
    k,
    x1,
    y0,
    k,
    x1,
    y1,
    k,
    x0,
    y0,
    k,
    x1,
    y1,
    k,
    x0,
    y1,
    k,
  ];
  return style === 'dusk'
    ? [...quad(0, -0.5, 0.5, -0.65, 1), ...quad(2, -1, 1, -1, 1)]
    : [...quad(0, -0.5, 0.5, 0, 1), ...quad(1, -1, 1, -1, 1), ...quad(2, -1, 1, -1, 1)];
}
