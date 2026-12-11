import { describe, expect, it } from 'vitest';
import { STRONG_BENCH_MS } from '../../src/quality/gpu';
import { scansFor } from '../../src/world/surface';

// S2 (s45, owner agreed): the scanned surfaces cost this laptop's Intel UHD two thirds of its frames (20-23 fps against a
// steady 60 without); they are for strong GPUs (D71). s63: strong is measured at load, never the brand.
describe('scans for a device', () => {
  const pc = { backend: 'webgpu' as const, coarsePointer: false, architecture: '' };
  it('keeps them on a GPU measured much faster than this laptop, whatever its brand', () => {
    expect(scansFor({ ...pc, vendor: 'nvidia', benchMs: STRONG_BENCH_MS / 2 })).toBe(true);
    expect(scansFor({ ...pc, vendor: 'intel', benchMs: STRONG_BENCH_MS / 2 })).toBe(true);
    expect(scansFor({ ...pc, vendor: '', benchMs: STRONG_BENCH_MS })).toBe(true);
  });
  it('leaves them off on slower GPUs, unmeasured ones, phones and WebGL2', () => {
    expect(scansFor({ ...pc, vendor: 'nvidia', benchMs: STRONG_BENCH_MS * 2 })).toBe(false);
    expect(scansFor({ ...pc, vendor: 'nvidia', benchMs: null })).toBe(false);
    expect(scansFor({ ...pc, coarsePointer: true, vendor: 'nvidia', benchMs: 0.1 })).toBe(false);
    expect(scansFor({ ...pc, backend: 'webgl2', vendor: 'nvidia', benchMs: 0.1 })).toBe(false);
  });
  it('leaves them off with no GPU path', () => {
    expect(scansFor(null)).toBe(false);
  });
});

describe('shadow cascades for a device (S2)', () => {
  it('four on a strong GPU, two elsewhere', async () => {
    const { shadowCascades } = await import('../../src/world/light');
    expect(shadowCascades(true)).toBe(4);
    expect(shadowCascades(false)).toBe(2);
  });
});
