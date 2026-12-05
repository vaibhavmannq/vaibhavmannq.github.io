import { describe, expect, it } from 'vitest';
import { scansFor } from '../../src/world/surface';

// S2 (s45, owner agreed): the scanned surfaces cost this laptop's Intel UHD two thirds of its frames (20-23 fps against a
// steady 60 without); they stay on discrete NVIDIA and AMD graphics (D71: better on strong machines)
describe('scans for a device', () => {
  const pc = { backend: 'webgpu' as const, coarsePointer: false };
  it('keeps them on discrete NVIDIA and AMD graphics', () => {
    expect(scansFor('', { ...pc, vendor: 'nvidia', architecture: 'blackwell' })).toBe(true);
    expect(scansFor('', { ...pc, vendor: 'amd', architecture: 'rdna-3' })).toBe(true);
  });
  it('leaves them off on integrated graphics, phones, unknown GPUs and WebGL2', () => {
    expect(scansFor('', { ...pc, vendor: 'intel', architecture: 'gen-12lp' })).toBe(false);
    expect(scansFor('', { ...pc, vendor: 'apple', architecture: 'metal-3' })).toBe(false);
    expect(scansFor('', { ...pc, vendor: '', architecture: '' })).toBe(false);
    expect(scansFor('', { backend: 'webgpu', coarsePointer: true, vendor: 'nvidia', architecture: '' })).toBe(false);
    expect(scansFor('', { backend: 'webgl2', coarsePointer: false, vendor: 'nvidia', architecture: '' })).toBe(false);
  });
  it('leaves them off with no GPU path', () => {
    expect(scansFor('', null)).toBe(false);
  });
  it('follows ?w2= over the device', () => {
    expect(scansFor('?w2=1', { ...pc, vendor: 'intel', architecture: '' })).toBe(true);
    expect(scansFor('?stop=night&w2=0', { ...pc, vendor: 'nvidia', architecture: '' })).toBe(false);
  });
});

describe('shadow cascades for a device (S2)', () => {
  it('four on a strong GPU, two elsewhere', async () => {
    const { shadowCascades } = await import('../../src/world/light');
    expect(shadowCascades(true)).toBe(4);
    expect(shadowCascades(false)).toBe(2);
  });
});
