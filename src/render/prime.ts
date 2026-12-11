import { BufferAttribute, BufferGeometry, type Camera, Mesh, Scene } from 'three';
import { mx_noise_float, mx_worley_noise_vec2, positionLocal, vec3 } from 'three/tsl';
import { MeshBasicNodeMaterial, Node, type NodeBuilder, type WebGPURenderer } from 'three/webgpu';

/** Passes its input through and calls `done` once its code is written (the build's last stage reached it). */
class Written extends Node {
  constructor(
    private readonly inner: Node,
    private readonly done: () => void,
  ) {
    super('vec3');
  }
  override generate(builder: NodeBuilder): string {
    const code = this.inner.build(builder, 'vec3') as string;
    this.done();
    return code;
  }
}

/**
 * Stage B1 (s58; since s60 only the sea's Worley is still a library noise: the Perlin is a baked texture, `world/noise.ts`): three r186 caches each TSL library function the first time any material builds it
 * (NodeBuilder.buildFunctionNode, one cache per backend). That first build writes the function's helpers in one order,
 * every later build in another, so the first material to use a noise function, drawn in two passes (the aurora: the
 * eye and the mirror; Golden's lantern and its copy in the shallows), gets two different WGSL texts for one graph and
 * the GPU compiles it twice (~3 s each on this laptop, cold). Building the noise functions once in a throwaway
 * material first sends every real material down the cached path: one text per graph.
 *
 * Resolves once the throwaway's code is written, not when its pipeline is built: that GPU compile (~1.1-1.7 s here,
 * cold) runs beside the loader's own instead of in front of it. Public API only (`compileAsync`, a `Node` subclass);
 * written for three r186.
 */
export function primeLibraryFunctions(renderer: WebGPURenderer, camera: Camera): Promise<void> {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  const material = new MeshBasicNodeMaterial();
  const p = positionLocal;
  // s60 (B3): the Perlin noise is a baked texture now (`world/noise.ts`); only the sea's Worley is still three's
  // s63: the aurora is back on mx_noise_float (2D; drawn twice, the eye and the mirror)
  const noise = vec3(mx_worley_noise_vec2(p.xy), 0)
    .add(vec3(mx_worley_noise_vec2(p), 0))
    .add(vec3(mx_noise_float(p.xy), 0, 0));
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; // compileAsync culls like a frame; the throwaway is one degenerate triangle
  const scene = new Scene();
  scene.add(mesh);
  return new Promise<void>((written) => {
    material.colorNode = new Written(noise, written) as unknown as typeof noise;
    const tidy = () => {
      material.dispose();
      geometry.dispose();
    };
    renderer.compileAsync(scene, camera).then(tidy, (e: unknown) => {
      console.warn('prime', e);
      tidy();
      written();
    });
  });
}
