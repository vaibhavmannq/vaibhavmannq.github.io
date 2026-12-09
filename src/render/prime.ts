import { BufferAttribute, BufferGeometry, type Camera, Mesh, Scene } from 'three';
import { mx_noise_float, mx_noise_vec3, mx_worley_noise_vec2, positionLocal, vec3 } from 'three/tsl';
import { MeshBasicNodeMaterial, type WebGPURenderer } from 'three/webgpu';

/**
 * s58 (prototype, `?fp`): three r186 caches each TSL library function the first time any material builds it
 * (NodeBuilder.buildFunctionNode, one cache per backend). That first build writes the function's helpers in one order,
 * every later build in another, so the first material to use a noise function, drawn in two passes (the aurora: the
 * eye and the mirror; Golden's lantern and its copy in the shallows), gets two different WGSL texts for one graph and
 * the GPU compiles it twice (~3 s each on this laptop, cold). Building the noise functions once in a throwaway
 * material first sends every real material down the cached path: one text per graph. Public API only (compileAsync).
 */
export async function primeLibraryFunctions(renderer: WebGPURenderer, camera: Camera): Promise<void> {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  const material = new MeshBasicNodeMaterial();
  const p = positionLocal;
  material.colorNode = vec3(mx_noise_float(p).add(mx_noise_float(p.xy)))
    .add(mx_noise_vec3(p))
    .add(mx_noise_vec3(p.xy))
    .add(vec3(mx_worley_noise_vec2(p.xy), 0))
    .add(vec3(mx_worley_noise_vec2(p), 0));
  const scene = new Scene();
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; // compileAsync culls like a frame; the throwaway is one degenerate triangle
  scene.add(mesh);
  await renderer.compileAsync(scene, camera);
  material.dispose();
  geometry.dispose();
}
