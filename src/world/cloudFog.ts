/**
 * The fog of a cloud pass (spec §4; plan F2 Task 2). Two pieces read one amount (0..1, from the flight's cloud
 * profile): a term in the scene's exp² fog, so the world dims into the cloud with distance, and a shell round the camera
 * that covers the sky (the sky takes no fog). Both take the cloud's colour: the hour's own horizon colour in that
 * compass direction, paled and lifted, so a pass is warm at dusk, violet at blue hour, grey-blue at night, and
 * brighter toward the sun or moon. The shell is hidden while the amount is 0: it costs nothing and never reaches the
 * sea's mirror outside a pass (Review Focus 3).
 */
import { cameraPosition, densityFogFactor, float, max, mix, normalize, positionWorld, uniform, vec3 } from 'three/tsl';
import { BackSide, Mesh, MeshBasicNodeMaterial, SphereGeometry } from 'three/webgpu';
import type { WorldPart } from './part';
import type { Sky } from './sky';

type V3 = ReturnType<Sky['horizonAt']>;
type Dir = Parameters<Sky['horizonAt']>[0];
type F = ReturnType<typeof densityFogFactor>;

/** exp² density when whole: 95 % hidden at 40 m. */
export const CLOUD_DENSITY = Math.sqrt(Math.log(20)) / 40;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smootherstep = (x: number) => {
  const t = clamp01(x);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** The scene fog's density for an amount. */
export const cloudDensity = (amount: number): number => CLOUD_DENSITY * clamp01(amount) ** 2;

/** The shell's opacity: none until the cloud is real (0.15), then up to 0.97 (the sun's glow still shows through). */
export const shellOpacity = (amount: number): number => 0.97 * smootherstep((clamp01(amount) - 0.15) / 0.85);

export interface CloudFog extends WorldPart {
  /** the scene fog's cloud term (0..1) */
  readonly factor: F;
  /** the cloud's colour seen along a direction (world, from the eye) */
  colour(dir: Dir): V3;
  /** set each frame from the flight */
  set(amount: number): void;
}

export function createCloudFog(sky: Sky): CloudFog {
  const density = uniform(0);
  const opacity = uniform(0);
  const colour = (dir: Dir): V3 => {
    const h = sky.horizonAt(dir);
    const lum = max(h.x, max(h.y, h.z));
    // paled toward its own brightest channel and lifted: a cloud lit by the hour's light
    return mix(h, vec3(lum, lum, lum), float(0.5)).mul(1.15) as unknown as V3;
  };
  const material = new MeshBasicNodeMaterial({
    side: BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  material.colorNode = colour(normalize(positionWorld.sub(cameraPosition)));
  material.opacityNode = opacity;
  const shell = new Mesh(new SphereGeometry(600, 32, 16), material);
  shell.name = 'cloudshell';
  // drawn before the pass's cards (renderOrder 9): they write no depth, so a shell drawn after would cover them
  shell.renderOrder = 8;
  shell.frustumCulled = false;
  shell.visible = false;
  return {
    object: shell,
    factor: densityFogFactor(density),
    colour,
    set(amount: number) {
      density.value = cloudDensity(amount);
      opacity.value = shellOpacity(amount);
      shell.visible = opacity.value > 0;
    },
    update(f) {
      shell.position.set(...f.pose.position);
    },
    setTier() {},
    dispose() {
      shell.geometry.dispose();
      material.dispose();
    },
  };
}
