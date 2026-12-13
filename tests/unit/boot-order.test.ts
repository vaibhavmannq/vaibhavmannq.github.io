import { describe, expect, it } from 'vitest';
import { partOrder } from '../../src/world/partOrder';

const ALL = ['terrain', 'sea', 'dressing', 'aurora', 'cloud', 'falls', 'grove', 'arch', 'stacks'];

describe('parts load nearest-first (plan M2.5 Task 8)', () => {
  it('opening at Night compiles falls and aurora before cloud and grove', () => {
    const order = partOrder(ALL, 'night');
    const at = (n: string) => order.indexOf(n);
    expect(at('falls')).toBeLessThan(at('cloud'));
    expect(at('falls')).toBeLessThan(at('grove'));
    expect(at('aurora')).toBeLessThan(at('cloud'));
    expect(at('aurora')).toBeLessThan(at('grove'));
  });

  it('keeps the ground first everywhere, and the rock first at Golden', () => {
    for (const stop of ['golden', 'night', 'beforedawn'] as const)
      expect(partOrder(ALL, stop).slice(0, 2)).toEqual(['terrain', 'sea']);
    const golden = partOrder(ALL, 'golden');
    expect(golden.indexOf('arch')).toBeLessThan(golden.indexOf('aurora'));
    expect(golden.indexOf('stacks')).toBeLessThan(golden.indexOf('falls'));
  });

  it('opening at Before dawn compiles Midnight’s cloud before Night’s falls', () => {
    const order = partOrder(ALL, 'beforedawn');
    expect(order.indexOf('cloud')).toBeLessThan(order.indexOf('falls'));
  });

  it('loses no part and keeps unknown names at the end', () => {
    const order = partOrder([...ALL, 'mystery'], 'midnight');
    expect([...order].sort()).toEqual([...ALL, 'mystery'].sort());
    expect(order[order.length - 1]).toBe('mystery');
  });
});
