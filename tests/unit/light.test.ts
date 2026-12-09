import { Scene } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import type { SkyAmbient } from '../../src/assets/manifest';
import { blendHours, HOURS } from '../../src/journey/hours';
import type { HourPreset } from '../../src/journey/types';
import {
  auroraDim,
  blacksMode,
  createLightUniforms,
  FOG_SCALE,
  floorFor,
  glitterCarry,
  glitterPower,
  lightValues,
  MOON_SIZE_DEG,
  moonCover,
  NIGHT_HAZE,
  shadowFloor,
} from '../../src/world/light';

const ambA: SkyAmbient = { ambientSky: [0.5, 0.4, 0.3], ambientGround: [0.1, 0.1, 0.1] };
const ambB: SkyAmbient = { ambientSky: [0.1, 0.2, 0.3], ambientGround: [0.0, 0.0, 0.2] };
const north: HourPreset = { ...HOURS.golden, key: { ...HOURS.golden.key, dir: [0, 1, 0] } };

describe('light values from an hour (spec §9.1)', () => {
  it('turns the coast light direction into three.js axes', () => {
    const v = lightValues(north, ambA, ambB, 0);
    expect(v.keyDir[0]).toBeCloseTo(0, 9);
    expect(v.keyDir[1]).toBeCloseTo(0, 9);
    expect(v.keyDir[2]).toBeCloseTo(-1, 9);
  });

  it('takes the ambient light from the sky that is showing', () => {
    expect(lightValues(north, ambA, ambB, 0).ambSky).toEqual(ambA.ambientSky);
    expect(lightValues(north, ambA, ambB, 1).ambSky).toEqual(ambB.ambientSky);
    expect(lightValues(north, ambA, ambB, 1).ambGround).toEqual(ambB.ambientGround);
  });

  it('has no moon when the hour has none, and a moon at night', () => {
    expect(lightValues(HOURS.golden, ambA, ambB, 0).moonStrength).toBe(0);
    expect(lightValues(HOURS.night, ambA, ambB, 0).moonStrength).toBeGreaterThan(0);
  });

  it('lets the aurora green the ambient light (the render lit the ground with it)', () => {
    const base = lightValues({ ...HOURS.night, aurora: 0 }, ambA, ambB, 0).ambSky;
    const lit = lightValues({ ...HOURS.night, aurora: 1 }, ambA, ambB, 0).ambSky;
    expect(base).toEqual(ambA.ambientSky);
    expect(lit[1] - base[1]).toBeCloseTo(0.1, 9);
    expect(lit[1] - base[1]).toBeGreaterThan(lit[0] - base[0]);
    expect(lightValues(HOURS.midnight, ambA, ambB, 0).cloud).toBe(1);
  });

  it('installs the lights and no fog of its own (boot sets the one fog, D17)', () => {
    const scene = new Scene();
    createLightUniforms().install(scene);
    expect(scene.fogNode ?? null).toBeNull();
    expect(scene.children.length).toBeGreaterThan(0);
  });

  it('never tints the sky: the renders used the hybrid style, which ignores sky_tint', () => {
    expect(lightValues(HOURS.bluehour, ambA, ambB, 0).skyTint).toEqual([1, 1, 1]);
  });
});

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (c: readonly number[]) => 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
// owner-references §17: "shadows no darker than about #10123a"
const FLOOR_MIN = luminance([0x10, 0x12, 0x3a].map((v) => toLinear(v / 255)));

describe('shadows keep colour (plan M2.5 Task 4; owner-references §14.4, §17)', () => {
  it('no hour’s shadow floor is darker than #10123a in linear light', () => {
    // D56 ("judge what looks good - rules can be bent"): Blue hour's floor at 0.4 under `?bh=` (s36, Task 19d: the
    // arch and stacks as the render's near-black silhouettes) and Night's at 0.5 under `?nb=` (s37, Task 20c: the right
    // wall and the near shore near-black as the render), the owner's A/B; every other hour keeps the rule
    for (const h of Object.values(HOURS))
      if (h.id !== 'bluehour' && h.id !== 'night')
        expect(luminance(shadowFloor(h)), h.id).toBeGreaterThanOrEqual(FLOOR_MIN);
  });

  it('the floor is tinted, not grey', () => {
    for (const h of Object.values(HOURS)) {
      const f = shadowFloor(h);
      expect(Math.max(...f) - Math.min(...f), h.id).toBeGreaterThan(0.002);
    }
    const dusk = shadowFloor(HOURS.dusk);
    expect(dusk[2]).toBeGreaterThan(dusk[1]); // violet
    const night = shadowFloor(HOURS.night);
    expect(night[2]).toBeGreaterThan(night[0]); // teal-blue
  });

  it('reaches the materials through the light values', () => {
    expect(lightValues(HOURS.night, ambA, ambB, 0).shadowFloor).toEqual(shadowFloor(HOURS.night));
  });
});

describe('the sky lights the land after sunset (plan M8 Task 7, s22: Dusk)', () => {
  it('doubles the sky fill at Dusk only, where the sun is set but the dome still bright', () => {
    expect(HOURS.dusk.key.strength).toBe(0);
    expect(HOURS.dusk.skyFill).toBe(2);
    // s40: Golden's shaded side lit by its bright dome (1.8; s47, owner "reduce the all black": 3), Sunrise's land
    // backlit (0.35); every other hour 1
    expect(HOURS.golden.skyFill).toBe(3);
    expect(HOURS.sunrise.skyFill).toBe(0.35);
    for (const h of Object.values(HOURS))
      if (!['dusk', 'golden', 'sunrise'].includes(h.id)) expect(h.skyFill, h.id).toBe(1);
  });

  it('blends through the flights and reaches the light values', () => {
    expect(blendHours(HOURS.sunset, HOURS.dusk, 0.5).skyFill).toBeCloseTo(1.5, 9);
    expect(lightValues(HOURS.dusk, ambA, ambB, 0).skyFill).toBe(2);
  });
});

describe('far layers pale at night (design review §3.3)', () => {
  it('thickens the haze 1.6× at night and leaves daylight alone', () => {
    const n = HOURS.night;
    expect(lightValues(n, ambA, ambB, 0).fogDensity).toBeCloseTo(n.fogAmount * FOG_SCALE * NIGHT_HAZE, 12);
    const g = HOURS.golden;
    expect(lightValues(g, ambA, ambB, 0).fogDensity).toBeCloseTo(g.fogAmount * FOG_SCALE, 12);
    expect(NIGHT_HAZE).toBe(1.6);
  });
});

describe('the moon and the aurora (reference book §1: a bright moon washes an aurora out)', () => {
  it('leaves the aurora at full strength under a crescent moon and halves it under a full one', () => {
    expect(auroraDim(0.12)).toBe(1);
    expect(auroraDim(0.2)).toBe(1);
    expect(auroraDim(0.5)).toBeCloseTo(0.5, 9);
    expect(auroraDim(0.85)).toBeCloseTo(auroraDim(0.15), 9);
    expect(auroraDim(0.35)).toBeCloseTo(0.75, 9);
  });
});

describe('a real moon (plan M2.5 Task 5; owner night-sky-and-moon 3, 4, 5, 8)', () => {
  it('draws a styled 1.6° disc at Midnight and Night', () => {
    for (const h of [HOURS.midnight, HOURS.night]) {
      const v = lightValues(h, ambA, ambB, 0);
      expect(v.moonStrength, h.id).toBeGreaterThan(0);
      expect(v.moonSize, h.id).toBeGreaterThanOrEqual(MOON_SIZE_DEG);
    }
    expect(MOON_SIZE_DEG).toBe(1.6);
  });

  it('tests the disc on squared angles, so a 0.8° radius survives float32 (WGSL cos is only good to 5e-4)', () => {
    const r = (0.8 * Math.PI) / 180;
    const at = (deg: number) => moonCover(Math.fround(Math.cos((deg * Math.PI) / 180)), r);
    expect(at(0)).toBe(1);
    expect(at(0.7)).toBe(1);
    expect(at(0.9)).toBe(0);
  });

  it('lights a crescent where the aurora is strong: its dark disc sits above, the lit limb faces the sun below', () => {
    const v = lightValues(HOURS.midnight, ambA, ambB, 0);
    const lit = (1 - Math.cos(2 * Math.PI * HOURS.midnight.world.moonPhase)) / 2;
    expect(v.moonShadowDir[1]).toBeGreaterThan(v.moonDir[1]); // shifted up in the sky
    const sep = Math.acos(
      v.moonShadowDir[0] * v.moonDir[0] + v.moonShadowDir[1] * v.moonDir[1] + v.moonShadowDir[2] * v.moonDir[2],
    );
    expect(sep).toBeCloseTo(2 * (((MOON_SIZE_DEG / 2) * Math.PI) / 180) * lit, 4);
  });
});

describe('sun and moon roads as glitter (plan M2.5 Task 5; reference book §3)', () => {
  it('narrows the road on calmer water', () => {
    expect(glitterPower(0.3)).toBeGreaterThan(glitterPower(0.55));
    expect(glitterPower(0.55)).toBeCloseTo(220, 6);
    expect(glitterPower(0.8)).toBeLessThan(220);
  });
});

// final review M8: the glitter's facets drift 0.05 m/s along the wind; the drift is carried frame by frame, so a wind
// that turns during a flight never makes the pattern jump, however long the page has been open
describe('glitter drift (plan M2.5 Task 5)', () => {
  it('moves at most 0.05 m/s × dt per frame, even when the wind turns', () => {
    let off: [number, number] = [0, 0];
    for (let i = 0; i < 600; i++) {
      const windAz = i < 300 ? 5 : 330; // night's wind, then midnight's
      const next = glitterCarry(off, { windAz, beaufort: 1 }, 1 / 60);
      expect(Math.hypot(next[0] - off[0], next[1] - off[1])).toBeLessThanOrEqual(0.05 / 60 + 1e-9);
      off = next;
    }
  });

  it('goes where the air goes (three.js x, z)', () => {
    const [x, z] = glitterCarry([0, 0], { windAz: 270, beaufort: 1 }, 1); // a west wind blows east: +x
    expect(x).toBeCloseTo(0.05, 6);
    expect(z).toBeCloseTo(0, 6);
  });
});

describe('the moon disc with no moon (final review M12)', () => {
  it('is a number, not NaN, at the moon itself when its size is 0', () => {
    expect(Number.isFinite(moonCover(1, 0))).toBe(true);
  });
});

describe('true blacks: ?blacks= (Phase 2 Task 14, owner s30)', () => {
  it('zero gives no lift', () => {
    for (const h of Object.values(HOURS)) expect(floorFor(h, 'zero'), h.id).toEqual([0, 0, 0]);
  });
  it('half is half of today in linear light', () => {
    for (const h of Object.values(HOURS)) {
      const today = shadowFloor(h);
      floorFor(h, 'half').forEach((c, i) => {
        expect(c).toBeCloseTo((today[i] as number) / 2, 9);
      });
    }
  });
  it('today is the floor as it was and the default again (owner, end of s33: "&blacks=today is better")', () => {
    expect(floorFor(HOURS.night, 'today')).toEqual(shadowFloor(HOURS.night));
    expect(blacksMode('nonsense')).toBe('today');
    expect(blacksMode(null)).toBe('today');
    expect(blacksMode('mid')).toBe('mid');
    expect(blacksMode('today')).toBe('today');
    expect(blacksMode('zero')).toBe('zero');
    expect(blacksMode('deep')).toBe('deep');
  });
  it('deep: no floor, half the sky fill and bounce; the others keep the fill', () => {
    const today = lightValues(HOURS.dusk, ambA, ambB, 0);
    const deep = lightValues(HOURS.dusk, ambA, ambB, 0, 'deep');
    expect(deep.shadowFloor).toEqual([0, 0, 0]);
    expect(deep.skyFill).toBeCloseTo(today.skyFill / 2, 9);
    expect(deep.fillGain).toBe(0.5);
    expect(lightValues(HOURS.dusk, ambA, ambB, 0, 'zero').skyFill).toBe(today.skyFill);
  });
  it('mid keeps most of the fill (the colour of shaded sides) and a third of the floor', () => {
    const today = lightValues(HOURS.dusk, ambA, ambB, 0);
    const mid = lightValues(HOURS.dusk, ambA, ambB, 0, 'mid');
    expect(mid.skyFill).toBeCloseTo(today.skyFill * 0.85, 9);
    mid.shadowFloor.forEach((c, i) => {
      expect(c).toBeCloseTo((today.shadowFloor[i] as number) * 0.35, 9);
    });
  });
  it('lightValues carries the chosen floor', () => {
    expect(lightValues(HOURS.night, ambA, ambB, 0, 'zero').shadowFloor).toEqual([0, 0, 0]);
  });
});
