import { describe, expect, it } from 'vitest';
import { type GpuHints, liveShadowsFor, strongGpu } from '../../src/quality/gpu';

const hints = (o: Partial<GpuHints>): GpuHints => ({
  backend: 'webgpu',
  coarsePointer: false,
  vendor: '',
  architecture: '',
  ...o,
});

describe('strongGpu', () => {
  it('is discrete NVIDIA or AMD on WebGPU, not touch', () => {
    expect(strongGpu(hints({ vendor: 'nvidia' }))).toBe(true);
    expect(strongGpu(hints({ vendor: 'amd' }))).toBe(true);
    expect(strongGpu(hints({ vendor: 'intel' }))).toBe(false);
    expect(strongGpu(hints({ vendor: 'nvidia', coarsePointer: true }))).toBe(false);
    expect(strongGpu(hints({ vendor: 'nvidia', backend: 'webgl2' }))).toBe(false);
    expect(strongGpu(null)).toBe(false);
  });
});

describe('liveShadowsFor', () => {
  it('leaves the live cascades out on Intel GPUs (no room: compiles and 4-13 ms a frame)', () => {
    expect(liveShadowsFor(hints({ vendor: 'intel' }))).toBe(false);
    expect(liveShadowsFor(hints({ vendor: 'intel', architecture: 'gen-12lp' }))).toBe(false);
  });
  it('keeps them on discrete GPUs, phones and GPUs it does not know', () => {
    expect(liveShadowsFor(hints({ vendor: 'nvidia' }))).toBe(true);
    expect(liveShadowsFor(hints({ vendor: 'amd' }))).toBe(true);
    expect(liveShadowsFor(hints({ vendor: 'qualcomm', coarsePointer: true }))).toBe(true);
    expect(liveShadowsFor(hints({ vendor: 'apple' }))).toBe(true);
    expect(liveShadowsFor(hints({ vendor: '' }))).toBe(true);
  });
  it('leaves them out on the WebGL2 path, whatever the GPU (owner s61: 8-12 ms a frame there, no adapter info)', () => {
    expect(liveShadowsFor(hints({ backend: 'webgl2' }))).toBe(false);
    expect(liveShadowsFor(hints({ backend: 'webgl2', vendor: 'nvidia' }))).toBe(false);
  });
  it('is off with no GPU path', () => {
    expect(liveShadowsFor(null)).toBe(false);
  });
});
