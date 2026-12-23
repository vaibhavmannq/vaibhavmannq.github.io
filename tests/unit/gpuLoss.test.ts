import { describe, expect, it } from 'vitest';
import { stillsAddress } from '../../src/app/gpuLoss';

describe('the stills after a lost GPU', () => {
  it('open at the rest the visitor stood at, with the rest of the address kept', () => {
    const to = new URL(stillsAddress('https://example.org/coast/?webgl&tier=low&rest=1&stay=1#night', 3) as string);
    expect(to.pathname).toBe('/coast/');
    expect(to.searchParams.has('nogl')).toBe(true);
    expect(to.searchParams.get('rest')).toBe('3');
    expect(to.searchParams.get('tier')).toBe('low');
    expect(to.searchParams.has('webgl')).toBe(true);
    expect(to.searchParams.has('stay')).toBe(false);
    expect(to.hash).toBe('#night');
  });
  it('are never opened from the stills: no loop', () => {
    expect(stillsAddress('https://example.org/coast/?nogl&rest=3', 3)).toBeNull();
    expect(stillsAddress(stillsAddress('https://example.org/coast/', 0) as string, 0)).toBeNull();
  });
});
