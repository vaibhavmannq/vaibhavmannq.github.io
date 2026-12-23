import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSound } from '../../src/sound/engine';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a browser that refuses an AudioContext', () => {
  it('leaves the world silent, never broken', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          throw new DOMException('no hardware', 'NotSupportedError');
        }
      },
    );
    const sound = createSound('/');
    expect(() => sound.prepare()).not.toThrow(); // it runs in the loading screen's own frame
    expect(await sound.toggle()).toBe(false);
    expect(sound.on).toBe(false);
  });
});

describe('the visitor’s choice', () => {
  const storage = (kept: Record<string, string>) => ({
    getItem: (k: string) => kept[k] ?? null,
    setItem: (k: string, v: string) => {
      kept[k] = v;
    },
  });
  it('off is a choice, nothing yet is not', async () => {
    vi.stubGlobal('sessionStorage', storage({}));
    const { soundRefused } = await import('../../src/sound/toggle');
    expect(soundRefused()).toBe(false);
    vi.stubGlobal('sessionStorage', storage({ sound: 'on' }));
    expect(soundRefused()).toBe(false);
    vi.stubGlobal('sessionStorage', storage({ sound: 'off' })); // kept through a reload
    expect(soundRefused()).toBe(true);
  });
});
