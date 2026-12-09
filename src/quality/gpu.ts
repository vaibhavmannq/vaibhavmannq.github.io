/** What the device says about its GPU (pipeline.ts reads it from the WebGPU device). */
export interface GpuHints {
  backend: 'webgpu' | 'webgl2';
  coarsePointer: boolean;
  /** GPUAdapterInfo's vendor and architecture, lower case ('' when the browser hides them) */
  vendor: string;
  architecture: string;
}

/** The hints for this visit, from the pipeline's GPU and the pointer (null: no GPU path). */
export function gpuHints(
  pipeline: { backend: 'webgpu' | 'webgl2'; gpu: { vendor: string; architecture: string } } | null,
): GpuHints | null {
  if (!pipeline) return null;
  const coarsePointer = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  return { backend: pipeline.backend, coarsePointer, ...pipeline.gpu };
}

/**
 * Pure: a strong GPU, which gets the costliest looks (S2, s45, owner agreed; D71: good on this laptop, better on strong
 * machines): discrete NVIDIA or AMD graphics on WebGPU, not a touch device. This laptop's Intel UHD, phones, unknown GPUs
 * and the WebGL2 path are not (Apple GPUs unmeasured, left out).
 */
export function strongGpu(gpu: GpuHints | null): boolean {
  if (!gpu || gpu.backend !== 'webgpu' || gpu.coarsePointer) return false;
  return gpu.vendor === 'nvidia' || gpu.vendor === 'amd';
}

/**
 * Pure: whether this visit draws the key light's live shadow cascades (light.ts) over the baked ones. Not on Intel GPUs:
 * on this laptop's Intel UHD they cost 4-13 ms a frame and ~13 shader programs, some compiled during the moves, and the
 * bake already shadows the land, rock and crowns at every hour. Decided once, at load: switching it later would rebuild
 * every lit material. Phones, discrete and unknown GPUs keep them (budget §3, owner s57; tiered shadow quality is the
 * usual pattern for this).
 */
export function liveShadowsFor(gpu: GpuHints | null): boolean {
  return gpu !== null && gpu.vendor !== 'intel';
}
