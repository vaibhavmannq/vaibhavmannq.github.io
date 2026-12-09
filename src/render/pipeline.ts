import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { smaa } from 'three/addons/tsl/display/SMAANode.js';
import { taau } from 'three/addons/tsl/display/TAAUNode.js';
import {
  acesFilmicToneMapping,
  dot,
  Fn,
  float,
  getViewPosition,
  If,
  max,
  min,
  mix,
  pass,
  perspectiveDepthToViewZ,
  rtt,
  saturation,
  screenSize,
  screenUV,
  smoothstep,
  sRGBTransferOETF,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  type Camera,
  type Material,
  Matrix4,
  type Node,
  NoToneMapping,
  type Object3D,
  PCFShadowMap,
  RenderPipeline,
  type RenderTarget,
  type Scene,
  WebGPURenderer,
} from 'three/webgpu';
import { GOLDEN_GRADE, LIVE_SHADOWS, type LightUniforms } from '../world/light';

/** Sunset's share of Golden's grade (s41). */
const SUNSET_GRADE = 0.8;

import type { Mirror } from '../world/sea';
import type { AaMode } from './aa';

/** The brightest a pixel may feed the bloom, scene-linear (s22: Golden's and Blue hour's glare). */
export const BLOOM_CAP = 3;

/**
 * The near field's defocus (plan world-to-100 Task 16j, s34; the owner's meadow photos: whatever stands at the lens of
 * a photograph focused on the view is soft). Distance (m) where the blur is full and where it is gone, and its radius as a
 * share of the screen's height. `?nb=a,b,c` while tuning.
 */
// s41 (finish plan §3 II; Sunset's right and down views: the thrift heads 1-2 m out blurred into pink smudges; the render
// has no lens blur): the blur gone by 1.6 m, full only under 0.5 m. `?nb=0.7,2.8` the s34 range.
export const NEAR_BLUR = { full: 0.5, none: 1.6, radius: 0.015 };
/** Its gather's share of the scene's size (s34: half size cost the phone ~1.7 fps on II → III; it is a soft blur). */
export const NEAR_BLUR_SCALE = 0.25;

/** The two settings the pipeline itself changes (the tier table lives in quality/tiers.ts). */
export interface PipelineTier {
  scale: number;
  bloom: boolean;
}

export interface Pipeline {
  readonly renderer: WebGPURenderer;
  readonly backend: 'webgpu' | 'webgl2';
  /** The GPU's vendor and architecture, lower case ('' when hidden or on WebGL2). */
  readonly gpu: { vendor: string; architecture: string };
  setScene(scene: Scene, camera: Camera, light: LightUniforms): void;
  setTier(t: PipelineTier, devicePixelRatio: number): void;
  resize(width: number, height: number): void;
  render(): void;
  /** Compile every shader and render each output once, while the canvas is still hidden. */
  warmUp(): Promise<void>;
  /**
   * Build `object`'s shaders for where it is really drawn: the scene pass. A bare compileAsync builds them for the canvas at the top level, which three.js r186 keys apart (a material's
   * build is keyed by its render context, and a context by its target and how deeply nested its render call is), so
   * a part that first showed mid-flight (the aurora, the cloud deck) was built again then: 0.7-0.8 s frames on the
   * laptop (s12 trace).
   */
  compile(object: Object3D, opts?: { mirror?: boolean; eye?: boolean }): Promise<void>;
  /**
   * Build the live shadow pass's shaders for a part that casts: three builds them the first time the caster falls in a
   * cascade, mid-frame (s56: the hurried visit's 0.5-1.7 s frames at move 1's start and end). Until the cascades exist
   * (their first frame), the part is queued and built then.
   */
  compileShadow(object: Object3D): Promise<void>;
  /** The sea's mirror: from now on `compile` also builds each part for it (R38, plan M6). */
  setMirror(mirror: Mirror | null): void;
  /** How much of the near field's defocus shows (0..1; boot sets it per frame from the stop: Sunset's, Task 16j). */
  setNearBlur(k: number): void;
  /** Throws away the temporal history (a cut: aa.ts `cutBetween`); a no-op unless the mode is `taau`. */
  resetHistory(): void;
  /** Pipelines still being built off the frame (S1): the loading screen waits for none. */
  pendingBuilds(): number;
  /**
   * The edge smoothing from now on (one of the modes given at creation). Only the last passes change, never the
   * world's shaders (TAAU's motion comes from the camera), so it follows the tier; call before `setTier`.
   */
  setAa(mode: AaMode): void;
}

/**
 * The upscaler (M8.5 #17, s24). Below full size the canvas used to shrink with the tier and the browser stretched it:
 * every edge and the text-sharp detail blurred together. Now the canvas stays full size, only the scene pass draws
 * smaller, and the last pass upscales it with a contrast-adaptive sharpen (after AMD's CAS: five taps, a weight from the
 * local contrast, so flat sky stays smooth and edges get their crispness back). `up` and `sharp` are the switches.
 */
export interface Upscale {
  up: boolean;
  /** 0 (none) .. 1 (strongest). */
  sharp: number;
}

/** Throws if neither WebGPU nor WebGL2 is available; boot shows the stills instead. */
export async function createPipeline(
  host: HTMLElement,
  forceWebGL: boolean,
  gpuTimer = false,
  upscale: Upscale = { up: false, sharp: 0.5 },
  aaModes: readonly AaMode[] = ['off'],
): Promise<Pipeline> {
  // s44 (audit item 2): the scanned surfaces need more than WebGPU's default 16 textures per shader: ask for what the
  // adapter offers (this laptop's Intel 48; desktop GPUs more), never more than it has (the request would fail)
  const requiredLimits: Record<string, number> = {};
  const gpu = (navigator as { gpu?: { requestAdapter(): Promise<{ limits: Record<string, number> } | null> } }).gpu;
  if (!forceWebGL && gpu) {
    const adapter = await gpu.requestAdapter().catch(() => null);
    for (const k of ['maxSampledTexturesPerShaderStage', 'maxSamplersPerShaderStage'])
      if (adapter && typeof adapter.limits[k] === 'number') requiredLimits[k] = adapter.limits[k] as number;
  }
  const renderer = new WebGPURenderer({
    antialias: false,
    forceWebGL,
    requiredLimits,
    // `?gpu`: the GPU's own time per frame, for the cost table (plan M2 Task 7); off for visitors.
    trackTimestamp: gpuTimer,
    // Opaque: every pixel is drawn, and the compositor need not blend the page under it.
    alpha: false,
  });
  await renderer.init();
  keyBuildsByOwnContext(renderer);
  const offFrame = buildsOffFrame(renderer);
  renderer.toneMapping = NoToneMapping;
  // item 1b (`?w1s=1`): the key's live shadow cascades (light.ts), soft-edged
  if (LIVE_SHADOWS) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
  }
  // The host is sized to the large viewport (world.css), which a phone's toolbar never changes.
  renderer.setSize(host.clientWidth, host.clientHeight);
  host.append(renderer.domElement);
  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true ? 'webgpu' : 'webgl2';
  const pipeline = new RenderPipeline(renderer);
  pipeline.outputColorTransform = false;

  /** the graded output per edge-smoothing mode, without and with bloom */
  const outputs = new Map<AaMode, { plain: Node<'vec4'>; glow: Node<'vec4'> }>();
  let aaNow: AaMode = aaModes[0] ?? 'off';
  let bloomOn = false;
  let view: { scene: Scene; camera: Camera } | null = null;
  let scenePass: ReturnType<typeof pass> | null = null;
  /**
   * s54: the call depth the scene pass draws at, as the renderer keys its render contexts (the mirror draws one deeper).
   * Read from the first frames drawn; until then 2, what r186 uses with this output chain (the output pass draws at 1,
   * the scene pass inside it at 2). Pre-builds aimed at depth 1 (R38's assumption) landed in a context never drawn: the
   * sea, built without its mirror, built again at its first draw (~8 s on a cold cache, s54 load timeline).
   */
  let eyeDepth = 2;
  let eyeDepthSeen = false;
  /** the key light, whose cascades (CSMShadowNode) draw the live shadow */
  let keyLight: Object3D | null = null;
  /** casters waiting for the cascades' first frame (`compileShadow`) */
  const shadowWaiting: Object3D[] = [];
  /**
   * the first cascade's map, material and camera once three has set them up. r186 internals (CSMShadowNode's
   * `_shadowNodes`): three has no public way to pre-build the shadow pass; if a later three renames them this returns
   * null and the shadow pass builds at first draw, as before (off the frame, `buildsOffFrame`)
   */
  const shadowSet = () => {
    const csm = (keyLight as { shadow?: { shadowNode?: unknown } } | null)?.shadow?.shadowNode as
      | {
          lights?: { shadow: { camera: Camera } }[];
          _shadowNodes?: { shadowMap?: unknown; getShadowMaterial?: () => Material }[];
        }
      | undefined;
    const node = csm?._shadowNodes?.[0];
    const camera = csm?.lights?.[0]?.shadow.camera;
    if (!node?.shadowMap || typeof node.getShadowMaterial !== 'function' || !camera) return null;
    return { map: node.shadowMap as RenderTarget, material: node.getShadowMaterial(), camera };
  };
  let mirror: Mirror | null = null;
  // the scene pass's share of the canvas (1 when not upscaling), and the bloom kept at its old cost
  const sceneScale = uniform(1);
  let bloomNode: ReturnType<typeof bloom> | null = null;
  let taauNode: ReturnType<typeof taau> | null = null;
  let velocityTex: ReturnType<typeof rtt> | null = null;
  /** this frame's and last frame's camera, unjittered (the camera-motion velocity, `setScene`) */
  const motion = {
    vp: uniform(new Matrix4()),
    prevVp: uniform(new Matrix4()),
    projInv: uniform(new Matrix4()),
    camWorld: uniform(new Matrix4()),
    fresh: true,
  };
  // the near field's defocus (Task 16j): how much shows, and the eye's clip planes for the depth's distance
  const near = { on: uniform(0), zNear: uniform(0.1), zFar: uniform(1000) };
  const nb = { ...NEAR_BLUR };
  let nearTex: ReturnType<typeof rtt> | null = null;
  /** TAAU gathers at the scene's size and resolves at the canvas's: like the upscaler, the canvas stays full size */
  const fullCanvas = () => upscale.up || aaNow === 'taau';
  const applyScale = () => {
    scenePass?.setResolutionScale(sceneScale.value);
    velocityTex?.setResolutionScale(sceneScale.value);
    bloomNode?.setResolutionScale(0.5 * sceneScale.value);
    nearTex?.setResolutionScale(NEAR_BLUR_SCALE * sceneScale.value);
  };
  const select = () => {
    const o = outputs.get(aaNow);
    const next = o ? (bloomOn ? o.glow : o.plain) : null;
    if (!next) return;
    pipeline.outputNode = next;
    pipeline.needsUpdate = true;
  };

  const info = (renderer.backend as { device?: { adapterInfo?: { vendor?: string; architecture?: string } } }).device
    ?.adapterInfo;
  return {
    renderer,
    backend,
    gpu: { vendor: (info?.vendor ?? '').toLowerCase(), architecture: (info?.architecture ?? '').toLowerCase() },
    pendingBuilds: () => offFrame.size,
    setScene(scene, camera, light) {
      view = { scene, camera };
      keyLight = light.lights.find((l) => (l as { castShadow?: boolean }).castShadow === true) ?? null;
      scenePass = pass(scene, camera);
      const raw = scenePass.getTextureNode('output');
      applyScale();
      // the contrast-adaptive sharpen, in the scene's own texels; the weight comes from brightness so colours keep
      const texel = vec2(1).div(screenSize.mul(sceneScale));
      const tap = (x: number, y: number) => raw.sample(screenUV.add(vec2(x, y).mul(texel))).rgb as Node<'vec3'>;
      const c = raw.sample(screenUV).rgb as Node<'vec3'>;
      const [n, w, e, so] = [tap(0, -1), tap(-1, 0), tap(1, 0), tap(0, 1)];
      const luma = (v: Node<'vec3'>) => {
        const l = dot(v, vec3(0.2126, 0.7152, 0.0722));
        return l.div(l.add(1)); // compressed, as CAS expects 0..1
      };
      const [lc, ln, lw, le, ls] = [luma(c), luma(n), luma(w), luma(e), luma(so)];
      const mn = min(lc, min(min(ln, lw), min(le, ls)));
      const mx = max(lc, max(max(ln, lw), max(le, ls)));
      const amp = min(mn, float(1).sub(mx)).div(mx.add(1e-4)).clamp(0, 1).sqrt();
      const wgt = amp.mul(float(-1).div(float(8).sub(float(3).mul(upscale.sharp))));
      const sharpened = max(c.add(n.add(w).add(e).add(so).mul(wgt)).div(wgt.mul(4).add(1)), vec3(0));
      if (aaModes.includes('taau') && scenePass) {
        // The motion TAAU reprojects with, from the camera alone (s29 Task 8): each pixel's depth placed back in the
        // world, seen by last frame's camera. A velocity output on every material re-keys every shader build (R38) and
        // broke the additive ones (their pipelines failed); the world is static but for water, grass and sprites, which
        // TAAU's colour clamp keeps from smearing.
        const depth = scenePass.getTextureNode('depth');
        const moved = Fn(() => {
          const d = depth.sample(screenUV).r;
          const world = motion.camWorld.mul(vec4(getViewPosition(screenUV, d, motion.projInv), 1));
          const now = motion.vp.mul(world);
          const before = motion.prevVp.mul(world);
          return vec4(now.xy.div(now.w).sub(before.xy.div(before.w)), 0, 1);
        })();
        velocityTex = rtt(moved, null, null, { resolutionScale: sceneScale.value });
        taauNode = taau(raw, depth, velocityTex, camera);
      }
      // The near field's defocus (Task 16j): at half size, each pixel gathers two rings round it; a tap counts by how
      // blurred its own point is, so a near blade spreads over the view behind it (a lens's foreground bokeh) and the view
      // never smears onto the blade. The share it covers is the near taps' share, or its own blur. Behind a uniform
      // branch: a stop without it pays one empty half-size quad.
      const sceneDepthN = scenePass.getTextureNode('depth');
      const cocAt = (at: Node<'vec2'>) =>
        smoothstep(
          nb.none,
          nb.full,
          perspectiveDepthToViewZ(sceneDepthN.sample(at).level(float(0)).r, near.zNear, near.zFar).negate(),
        );
      const rings: [number, number, number][] = [];
      for (let k = 0; k < 6; k++)
        rings.push([0.5 * Math.cos((k + 0.25) * (Math.PI / 3)), 0.5 * Math.sin((k + 0.25) * (Math.PI / 3)), 0.6]);
      for (let k = 0; k < 10; k++) rings.push([Math.cos((k * Math.PI) / 5), Math.sin((k * Math.PI) / 5), 1]);
      const gather = Fn(() => {
        const out = vec4(0).toVar();
        If(near.on.greaterThan(0.001), () => {
          const own = cocAt(screenUV);
          const step = vec2(float(nb.radius).mul(screenSize.y.div(screenSize.x)), nb.radius);
          const sum = vec3(0).toVar();
          const wsum = float(0).toVar();
          const all = (raw.sample(screenUV).level(float(0)).rgb as Node<'vec3'>).toVar();
          for (const [x, y, ring] of rings) {
            const at = screenUV.add(vec2(x, y).mul(step));
            const c = cocAt(at);
            const col = raw.sample(at).level(float(0)).rgb as Node<'vec3'>;
            // an outer tap only counts for a point blurred enough to reach it
            const w = ring < 1 ? c : c.mul(c);
            sum.addAssign(col.mul(w));
            wsum.addAssign(w);
            all.addAssign(col);
          }
          // a blurred near point is the whole disc's average, the view behind included (a thin blade at the lens is a
          // faint wide band, not a solid one); a point behind takes only the near points' light that spills onto it
          const nearAvg = sum.div(wsum.max(1e-4));
          const allAvg = all.div(rings.length + 1);
          const spill = wsum.div(rings.length * 0.55).min(1);
          const cover = max(own, spill);
          const col = mix(nearAvg, allAvg, own.div(cover.max(1e-4)));
          out.assign(vec4(col, cover.mul(near.on)));
        });
        return out;
      })();
      nearTex = rtt(gather, null, null, { resolutionScale: NEAR_BLUR_SCALE * sceneScale.value });
      const nearBlur = nearTex.sample(screenUV);
      const defocus = (c: typeof raw) =>
        vec4(mix((c as unknown as Node<'vec4'>).rgb, nearBlur.rgb, nearBlur.a), 1) as unknown as typeof raw;
      const direct = defocus((upscale.up ? vec4(sharpened, 1) : raw) as unknown as typeof raw);
      const temporal = (taauNode
        ? defocus(taauNode.getTextureNode() as unknown as typeof raw)
        : direct) as unknown as typeof raw;
      // The renders' vivid grade (grade.py, as in the slice): ACES, saturation 1.32, a warm tint, a soft vignette.
      const grade = (c: Node<'vec4'>): Node<'vec4'> => {
        let g = acesFilmicToneMapping(c.rgb, light.exposure) as Node<'vec3'>;
        g = (saturation(g, 1.32) as Node<'vec3'>).mul(vec3(1.03, 1.0, 0.98)).clamp(0, 1);
        // Golden's own grade (s35, Task 17d; the Golden render against ours: deep violet-black darks and saturated gold
        // against violet, where ours read sepia, an even beige-brown). The darks sink (a toe: pow 1.35 below mid grey,
        // highlights kept), the shadows lean violet and the lights gold (a split tone by brightness), and the mid tones
        // gain saturation. Weighted by the hour (1 at Golden, fading through its rides); `?grade=` for the A/B.
        // in a branch on its weight (s35 close: computed on every pixel at every hour it cost ~0.5 ms at low elsewhere)
        {
          // s41 (finish plan §3 II; the Sunset render: dark violet bases under lit gold tips, where ours was one
          // orange-sepia wash): Sunset takes a share of the same grade by its own weight (`?ssgr=` its share)
          const k = (light.grade as unknown as Node<'float'>)
            .mul(GOLDEN_GRADE)
            .add((light.sunsetLook as unknown as Node<'float'>).mul(SUNSET_GRADE));
          const g0 = g;
          g = Fn(() => {
            const gv = vec3(g0).toVar();
            If(k.greaterThan(0.001), () => {
              const y = dot(gv, vec3(0.2126, 0.7152, 0.0722));
              const toe = gv.mul(
                y
                  .add(1e-4)
                  .pow(0.35)
                  .mul(smoothstep(0.0, 0.6, y).oneMinus())
                  .add(smoothstep(0.0, 0.6, y)),
              );
              const split = mix(vec3(0.93, 0.9, 1.1), vec3(1.05, 1.0, 0.9), smoothstep(0.08, 0.55, y));
              const graded = (saturation(toe.mul(split), 1.18) as Node<'vec3'>).clamp(0, 1);
              gv.assign(mix(gv, graded, k));
            });
            return gv;
          })() as Node<'vec3'>;
        }
        const q = screenUV
          .sub(0.5)
          .mul(vec2(screenSize.x.div(screenSize.y), 1))
          .length();
        g = g.mul(float(1).sub(smoothstep(0.45, 1.15, q).pow(1.6).mul(0.24)));
        // The shadow floor (plan M2.5 Task 4; owner-references §17): the darkest pixels lift to the hour's tinted floor
        // and anything 4× brighter than it is untouched; the lift's slope stays under 1, so the order of tones holds.
        const lum = (c: Node<'vec3'>) => dot(c, vec3(0.2126, 0.7152, 0.0722));
        const floor = light.shadowFloor as unknown as Node<'vec3'>;
        g = g.add(floor.mul(float(1).sub(smoothstep(0, lum(floor).mul(4), lum(g)))));
        return vec4(sRGBTransferOETF(g) as Node<'vec3'>, 1);
      };
      // FXAA and SMAA read the graded (display) colours, as they are designed to
      const smooth = (mode: AaMode, c: Node<'vec4'>): Node<'vec4'> =>
        (mode === 'fxaa' ? fxaa(c) : mode === 'smaa' ? smaa(c) : c) as unknown as Node<'vec4'>;
      // The glow is fed light capped at BLOOM_CAP (plan M8 Task 7, s22): the sun's road on the water reaches tens of
      // units, and uncapped its bloom spread a white haze over Golden's near sand and lantern and a hot patch at Blue
      // hour's arch (the renders show a compact sun and its reflection). Lanterns, falls and fireflies sit under it.
      // fed from the unsharpened pass: the bloom blurs anyway, and the sharpen's five taps per bloom texel cost for nothing
      const capped = vec4((raw as unknown as Node<'vec4'>).rgb.min(BLOOM_CAP), 1) as unknown as typeof raw;
      bloomNode = bloom(capped, 0.22, 0.45, 1.6);
      applyScale();
      outputs.clear();
      for (const mode of aaModes) {
        const color = mode === 'taau' ? temporal : direct;
        outputs.set(mode, {
          plain: smooth(mode, grade(color as unknown as Node<'vec4'>)),
          glow: smooth(mode, grade(color.add(bloomNode) as Node<'vec4'>)),
        });
      }
      select();
    },
    setTier(t, devicePixelRatio) {
      // upscaling below full size: the canvas at full size, the scene pass at the tier's share of it
      const up = fullCanvas() && t.scale < 1;
      renderer.setPixelRatio(devicePixelRatio * (up ? 1 : t.scale));
      sceneScale.value = up ? t.scale : 1;
      applyScale();
      if (t.bloom !== bloomOn) {
        bloomOn = t.bloom;
        select();
      }
    },
    resize(width, height) {
      renderer.setSize(width, height);
    },
    render() {
      if (shadowWaiting.length > 0 && shadowSet()) {
        for (const o of shadowWaiting.splice(0)) void (this as Pipeline).compileShadow(o);
      }
      if (aaNow === 'taau' && view) {
        const cam = view.camera;
        cam.updateMatrixWorld();
        motion.prevVp.value.copy(motion.vp.value);
        motion.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
        if (motion.fresh) motion.prevVp.value.copy(motion.vp.value);
        motion.fresh = false;
        motion.projInv.value.copy(cam.projectionMatrixInverse);
        motion.camWorld.value.copy(cam.matrixWorld);
      }
      const contexts = (renderer as unknown as { _renderContexts?: { get?: (...a: unknown[]) => unknown } })
        ._renderContexts;
      const get = contexts?.get;
      const target = scenePass?.renderTarget;
      if (!eyeDepthSeen && contexts && typeof get === 'function' && target) {
        // watch which depth the scene pass's target is drawn at, once
        contexts.get = (r: unknown, m: unknown, d: unknown) => {
          if (r === target && typeof d === 'number' && !eyeDepthSeen) {
            eyeDepth = d;
            eyeDepthSeen = true;
            performance.mark(`eye:depth:${d}`);
          }
          return get.call(contexts, r, m, d);
        };
        try {
          pipeline.render();
        } finally {
          contexts.get = get;
        }
        return;
      }
      pipeline.render();
    },
    setNearBlur(k) {
      near.on.value = nb.radius > 0 ? k : 0; // `?nb=…,0`: off (s34 phone test)
      const cam = view?.camera as { near?: number; far?: number } | undefined;
      if (cam?.near && cam.far) {
        near.zNear.value = cam.near;
        near.zFar.value = cam.far;
      }
    },
    setMirror(m) {
      mirror = m;
      // s54: what is already in the scene (the skies' cards, the lantern) was built before the mirror existed; build it
      // for the mirror now, or its first draw in the mirror builds it then (2-3 s of builds right as the world was whole)
      if (m && view) void (this as Pipeline).compile(view.scene, { eye: false });
    },
    setAa(mode) {
      if (mode === aaNow || !aaModes.includes(mode)) return;
      aaNow = mode;
      motion.fresh = true;
      select();
    },
    resetHistory() {
      motion.fresh = true;
      // r186 has no public reset: a history target of another size makes the next frame re-seed it from this frame
      (
        taauNode as unknown as { _historyRenderTarget?: { setSize(w: number, h: number): void } } | null
      )?._historyRenderTarget?.setSize(1, 1);
    },
    async compile(object, opts) {
      const target = scenePass?.renderTarget;
      if (!view || !target) return;
      // compileAsync picks its render context before its first await, at nesting depth 0, but the scene pass draws at
      // `eyeDepth` and the sea's mirror inside it one deeper; so the target and the depth are set only around each call.
      // r186 internals: Renderer._renderContexts.get(target, mrt, callDepth).
      const contexts = (renderer as unknown as { _renderContexts?: { get?: (...a: unknown[]) => unknown } })
        ._renderContexts;
      const get = contexts?.get;
      // another three.js version: the plain compile (a first-use hitch, never a part left out)
      if (!contexts || typeof get !== 'function') return renderer.compileAsync(object, view.camera, view.scene);
      const at = (depth: number, rt: typeof target, camera: Camera) => {
        const previous = renderer.getRenderTarget();
        contexts.get = (r: unknown, m: unknown) => get.call(contexts, r, m, depth);
        renderer.setRenderTarget(rt);
        try {
          return renderer.compileAsync(object, camera, (view as { scene: Scene }).scene);
        } finally {
          contexts.get = get;
          renderer.setRenderTarget(previous);
        }
      };
      const eye = view.camera;
      // Culling is off for both calls, so everything the part holds is built wherever the eye is: the eye's own call
      // culled by the current view, so a part out of view when it joined (the spots' glints, opening at Midnight)
      // built on its first trip, mid-flight (R121, plan M8 Task 1).
      const culled: Object3D[] = [];
      object.traverse((o) => {
        if (o.frustumCulled) {
          culled.push(o);
          o.frustumCulled = false;
        }
      });
      const builds: Promise<unknown>[] = [];
      try {
        if (opts?.eye !== false) builds.push(at(eyeDepth, target, eye));
        // R38 (plan M6): the mirror's first draw of a part (the aurora, the cloud deck, the cave) built its shaders
        // mid-flight: 0.45-1.1 s on this laptop with no shader cache, 0.15-0.2 s on the phone. Its camera is a clone
        // whose matrices are last frame's reflection. This needs keyBuildsByOwnContext (below): without it the eye's
        // parts drew with the mirror's camera (s12).
        if (mirror && opts?.mirror !== false) builds.push(at(eyeDepth + 1, mirror.target(eye), mirror.camera(eye)));
      } finally {
        for (const o of culled) o.frustumCulled = true;
      }
      await Promise.all(builds);
    },
    compileShadow(object) {
      if (!LIVE_SHADOWS || !view) return Promise.resolve();
      const set = shadowSet();
      // not awaited: nothing is drawn behind the loading screen until a frame, and that frame sets the cascades up
      if (!set) {
        shadowWaiting.push(object);
        return Promise.resolve();
      }
      const scene = view.scene;
      // the shadow pass as three draws it (ShadowNode.updateShadow): the light's shadow material over every caster,
      // into the cascade's map with no MRT, seen by the cascade's camera; the cascades share their shaders
      const previous = { target: renderer.getRenderTarget(), mrt: renderer.getMRT(), over: scene.overrideMaterial };
      // every caster is built, wherever it is and whether it shows yet: a part's hidden children (a place's own plants,
      // shown as the flight nears) cast once shown, and compileAsync skips what is hidden or out of view
      const culled: Object3D[] = [];
      const hidden: Object3D[] = [];
      object.traverse((o) => {
        if (o.frustumCulled) {
          culled.push(o);
          o.frustumCulled = false;
        }
        if (!o.visible && o !== object) {
          hidden.push(o);
          o.visible = true;
        }
      });
      let build: Promise<unknown>;
      try {
        renderer.setMRT(null);
        renderer.setRenderTarget(set.map);
        scene.overrideMaterial = set.material;
        build = renderer.compileAsync(object, set.camera, scene);
      } finally {
        scene.overrideMaterial = previous.over;
        renderer.setRenderTarget(previous.target);
        renderer.setMRT(previous.mrt);
        for (const o of culled) o.frustumCulled = true;
        for (const o of hidden) o.visible = false;
      }
      return build.then(() => undefined);
    },
    async warmUp() {
      if (!view) return;
      // s54: built for the scene pass, where it is drawn: a bare compileAsync built the whole scene for the canvas's own
      // context, keyed apart from the scene pass by r186, so it was built twice (4.2 s of a fresh load)
      await (this as Pipeline).compile(view.scene, { mirror: false });
      performance.mark('warm:scene');
      // every output this visit may switch to (the tiers' edge smoothing, bloom on and off) drawn once, hidden
      const [wantedBloom, wantedAa] = [bloomOn, aaNow];
      for (const mode of aaModes)
        for (const b of [false, true]) {
          aaNow = mode;
          bloomOn = b;
          select();
          pipeline.render();
        }
      bloomOn = wantedBloom;
      aaNow = wantedAa;
      select();
    },
  };
}

/**
 * R38 (plan M6). three.js r186 shares a shader's camera uniforms ("render" group) between every build made under the
 * same `renderer._currentRenderContext` (NodeBuilder._getBindGroup). A real draw builds with its own context set; a
 * compileAsync builds after the call has returned, with no context, so the eye's and the mirror's pre-built parts got
 * one camera buffer, and the mirror's camera, written last, drew the eye's view upside down (s12, s19). Each build is
 * keyed by its own render object's context, as a real draw would key it.
 */
export function keyBuildsByOwnContext(renderer: WebGPURenderer): void {
  const r = renderer as unknown as {
    _currentRenderContext: unknown;
    debug: { onNodeBuilderCreated: ((builder: unknown, renderObject: unknown) => void) | null };
  };
  const previous = r.debug.onNodeBuilderCreated;
  r.debug.onNodeBuilderCreated = (builder, renderObject) => {
    previous?.(builder, renderObject);
    const context = (renderObject as { context?: unknown } | undefined)?.context;
    const b = builder as { _getBindGroup?: (...a: unknown[]) => unknown };
    const own = b._getBindGroup;
    if (!context || typeof own !== 'function') return;
    b._getBindGroup = function (this: unknown, ...args: unknown[]) {
      const outer = r._currentRenderContext;
      r._currentRenderContext = context;
      try {
        return own.apply(this, args);
      } finally {
        r._currentRenderContext = outer;
      }
    };
  };
}

/**
 * S1 (s45). three.js r186 builds a render pipeline inside the frame that first needs it (createRenderPipeline, sync);
 * only `compileAsync` builds off the frame, and it never reaches the shadow pass nor every pass a part is first drawn
 * in. On the laptop's Intel GPU one pipeline takes 1-7 s to compile, so each was a 1-7 s freeze (2-6 s after the world
 * showed, from the shadow pass). Now a scene object's pipeline is always asked for asynchronously: three skips its draw
 * until it is ready (Pipelines.isReady), so a part or its shadow comes a moment late instead of the frame stopping.
 * The full-screen passes (the grade, the edge smoothing, the output) stay as they were: one skipped would blank the
 * frame. Returns the builds still pending.
 */
export function buildsOffFrame(renderer: WebGPURenderer): Set<Promise<unknown>> {
  const pending = new Set<Promise<unknown>>();
  type Pipes = { updateForRender(ro: unknown): void; getForRender(ro: unknown, promises: Promise<unknown>[]): unknown };
  const r = renderer as unknown as { _pipelines?: Pipes; _renderObjectFunction: unknown };
  const pipes = r._pipelines;
  if (!pipes) return pending;
  const own = pipes.updateForRender.bind(pipes);
  pipes.updateForRender = (ro) => {
    if ((ro as { object?: { isQuadMesh?: boolean } }).object?.isQuadMesh === true) {
      own(ro);
      return;
    }
    const sink: Promise<unknown>[] = [];
    pipes.getForRender(ro, sink);
    for (const p of sink) {
      pending.add(p);
      p.then(
        () => pending.delete(p),
        () => pending.delete(p),
      );
    }
  };
  return pending;
}
