import { describe, expect, it } from 'vitest';
import { type GpuHints, LIVE_SHADOW_BENCH_MS, liveShadowsFor, STRONG_BENCH_MS, strongGpu } from '../../src/quality/gpu';

const hints = (o: Partial<GpuHints>): GpuHints => ({
  backend: 'webgpu',
  coarsePointer: false,
  vendor: '',
  architecture: '',
  benchMs: null,
  ...o,
});

// s63 (owner: "it shouldn't be based on intel only, i have 11gen i3 ... if someone has i5 or i7 or amd then it will be
// better"): the GPU's measured speed decides, never its brand (Brave hides the brand anyway)
describe('liveShadowsFor (measured, s63)', () => {
  it('takes the live cascades on any GPU fast enough, Intel included', () => {
    expect(liveShadowsFor(hints({ vendor: 'intel', benchMs: LIVE_SHADOW_BENCH_MS * 0.9 }))).toBe(true);
    expect(liveShadowsFor(hints({ vendor: '', benchMs: 1 }))).toBe(true);
    expect(liveShadowsFor(hints({ vendor: 'qualcomm', coarsePointer: true, benchMs: 2 }))).toBe(true);
  });
  it('leaves them out on a GPU too slow for them, whatever its brand', () => {
    expect(liveShadowsFor(hints({ vendor: 'nvidia', benchMs: LIVE_SHADOW_BENCH_MS * 1.1 }))).toBe(false);
    expect(liveShadowsFor(hints({ vendor: 'intel', benchMs: LIVE_SHADOW_BENCH_MS * 2 }))).toBe(false);
  });
  it('leaves them out when the GPU could not be measured (a timeout, an error)', () => {
    expect(liveShadowsFor(hints({ vendor: 'nvidia', benchMs: null }))).toBe(false);
  });
  it('leaves them out on the WebGL2 path, whatever the GPU (owner s61: 8-12 ms a frame there)', () => {
    expect(liveShadowsFor(hints({ backend: 'webgl2', benchMs: 1 }))).toBe(false);
  });
  it('is off with no GPU path', () => {
    expect(liveShadowsFor(null)).toBe(false);
  });
});

describe('strongGpu (measured, s63)', () => {
  it('is a GPU much faster than this laptop on WebGPU, not touch, whatever its brand', () => {
    expect(strongGpu(hints({ vendor: 'intel', benchMs: STRONG_BENCH_MS * 0.9 }))).toBe(true);
    expect(strongGpu(hints({ vendor: 'nvidia', benchMs: STRONG_BENCH_MS * 1.1 }))).toBe(false);
    expect(strongGpu(hints({ benchMs: 0.1, coarsePointer: true }))).toBe(false);
    expect(strongGpu(hints({ benchMs: 0.1, backend: 'webgl2' }))).toBe(false);
    expect(strongGpu(hints({ vendor: 'nvidia', benchMs: null }))).toBe(false);
    expect(strongGpu(null)).toBe(false);
  });
  it('asks for more than the live shadows do', () => {
    expect(STRONG_BENCH_MS).toBeLessThan(LIVE_SHADOW_BENCH_MS);
  });
});
