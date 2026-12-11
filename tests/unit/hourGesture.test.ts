import { describe, expect, it } from 'vitest';
import { HOLD_MS, hourGestureFrom, pressKind } from '../../src/journey/hourGesture';

const press = (o: Partial<Parameters<typeof pressKind>[1]> = {}) => ({
  touch: false,
  button: 0,
  shift: false,
  fingers: 1,
  ...o,
});

// s64 (Stage 3 §4.3, `?hd`): what a drag on the world does at a rest
describe('the hour gesture on the world', () => {
  it('reads ?hd (a, the bar, by default)', () => {
    expect(hourGestureFrom(null)).toBe('a');
    expect(hourGestureFrom('b')).toBe('b');
    expect(hourGestureFrom('c')).toBe('c');
    expect(hourGestureFrom('x')).toBe('a');
  });
  it('a: the world only looks around (the hour is on the bar)', () => {
    expect(pressKind('a', press())).toBe('look');
    expect(pressKind('a', press({ touch: true }))).toBe('look');
    expect(pressKind('a', press({ shift: true }))).toBe('look');
  });
  it('b: one finger or the left button turns the hour; two fingers or the right button look', () => {
    expect(pressKind('b', press({ touch: true }))).toBe('hour');
    expect(pressKind('b', press({ touch: true, fingers: 2 }))).toBe('look');
    expect(pressKind('b', press())).toBe('hour');
    expect(pressKind('b', press({ button: 2 }))).toBe('look');
  });
  it('c: Shift + drag turns the hour at once; else a plain drag looks, and only a hold first turns the hour', () => {
    expect(pressKind('c', press({ shift: true }))).toBe('hour');
    expect(pressKind('c', press())).toBe('hold');
    expect(pressKind('c', press({ touch: true }))).toBe('hold');
    expect(pressKind('c', press({ touch: true, fingers: 2 }))).toBe('look');
    expect(HOLD_MS).toBeGreaterThanOrEqual(300);
  });
});
