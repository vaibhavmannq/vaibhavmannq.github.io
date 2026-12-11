/** What the device says about its GPU (pipeline.ts reads it from the WebGPU device). */
export interface GpuHints {
  backend: 'webgpu' | 'webgl2';
  coarsePointer: boolean;
  /** GPUAdapterInfo's vendor and architecture, lower case ('' when the browser hides them) */
  vendor: string;
  architecture: string;
  /** s63: this GPU's time for the load's fixed workload (quality/gpuBench.ts), ms; null where not measured */
  benchMs: number | null;
}

/** The hints for this visit, from the pipeline's GPU and the pointer (null: no GPU path). */
export function gpuHints(
  pipeline: {
    backend: 'webgpu' | 'webgl2';
    gpu: { vendor: string; architecture: string; benchMs: number | null };
  } | null,
): GpuHints | null {
  if (!pipeline) return null;
  const coarsePointer = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  return { backend: pipeline.backend, coarsePointer, ...pipeline.gpu };
}

/**
 * s63: the workload's time (quality/gpuBench.ts) at or under which the live shadow cascades fit. This laptop's 11th-gen
 * i3 (Intel UHD, 48 EU) is the measured reference: there the cascades cost 4-13 ms a frame at low (s57), over a quarter
 * of a 60 fps frame, so it needs a GPU about twice as fast (an i5/i7's Iris Xe is ~2-2.5x, discrete and recent phone
 * GPUs far more). This laptop measures 10-16 ms (s63, 5 loads, median 11.3; the console logs 'gpu bench'): half its
 * fastest run, so it never takes them.
 */
export const LIVE_SHADOW_BENCH_MS = 5;
/** s63: the strong GPU's looks (more cascades, the costliest surfaces): ~6x this laptop or faster. */
export const STRONG_BENCH_MS = 2;

/**
 * Pure: a strong GPU, which gets the costliest looks (S2, s45; D71: good on this laptop, better on strong machines):
 * measured at load (s63, owner: never by brand) much faster than this laptop, on WebGPU, not a touch device (phones keep
 * the middle looks for their heat and battery).
 */
export function strongGpu(gpu: GpuHints | null): boolean {
  if (!gpu || gpu.backend !== 'webgpu' || gpu.coarsePointer || gpu.benchMs === null) return false;
  return gpu.benchMs <= STRONG_BENCH_MS;
}

/**
 * Pure: whether this visit draws the key light's live shadow cascades (light.ts) over the baked ones. Decided once, at
 * load (switching later would rebuild every lit material), by the GPU's measured speed (s63, owner: "it shouldn't be
 * based on intel only"; Brave hides the brand anyway): on WebGPU, a GPU at least about twice this laptop's speed. Never
 * on WebGL2 (owner s61: the cascades cost 8-12 ms a frame there on this laptop; the older devices' path). A GPU that
 * could not be measured keeps the baked shadows.
 */
export function liveShadowsFor(gpu: GpuHints | null): boolean {
  return gpu !== null && gpu.backend === 'webgpu' && gpu.benchMs !== null && gpu.benchMs <= LIVE_SHADOW_BENCH_MS;
}
