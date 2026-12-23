/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { Manifest } from '../../src/assets/manifest';
import { worldUrl } from '../../src/assets/worldUrl';
import { REST_STOPS } from '../../src/journey/scenes';
import { decodeArch } from '../../src/world/arch';
import { openingFiles } from '../../src/world/openingFiles';
import { openingParts } from '../../src/world/partOrder';
import { SURFACE_FILES } from '../../src/world/surface';
import { unpackPlanes } from '../../src/world/volClouds';
import { worldVersions } from '../../tools/world/versions';

const manifest = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')) as Manifest;
const versions = worldVersions('public/world/');

describe('the version in a world file’s address', () => {
  it('is the manifest’s own hash of the file, and moves with the file', () => {
    for (const f of manifest.files) expect(versions[f.path], f.path).toBe(f.sha256.slice(0, 8));
  });
  it('is there for every file the opening views and the scans ask for', () => {
    const asked = new Set(['manifest.json', 'sky/cards.webp', 'sky/clouds.webp', 'sky/cards.json', ...SURFACE_FILES]);
    for (const stops of REST_STOPS) {
      const { first, then } = openingFiles(manifest.base, openingParts(...stops));
      for (const f of [...first, ...then]) asked.add(f.path);
    }
    for (const path of asked) {
      expect(existsSync(`public/world/${path}`), path).toBe(true);
      expect(worldUrl(path, '/w/', versions)).toMatch(/^\/w\/.+\?v=[0-9a-f]{8}$/);
    }
    expect(worldUrl('not/listed.bin', '/w/', versions)).toBe('/w/not/listed.bin');
  });
});

describe('the files the opening view asks for at once', () => {
  const paths = (rest: number, onlyHere = false) => {
    const { first, then } = openingFiles(manifest.base, openingParts(...(REST_STOPS[rest] ?? [])), onlyHere);
    return [...first, ...then].map((f) => f.path);
  };
  it('are the place’s own: no arch at the falls, no cliffs at the arch', () => {
    expect(paths(0)).toEqual(expect.arrayContaining(['stops/headland/arch.bin', 'stops/cove/cliffs.bin']));
    expect(paths(3)).toContain('stops/cove/grove.bin'); // the rim's trees
    expect(paths(3).filter((p) => /arch|stacks|cliffs/.test(p))).toEqual([]);
    expect(paths(2)).not.toContain('stops/cove/cliffs.bin');
  });
  it('leave out for the walk what loadBase leaves out', () => {
    expect(paths(2, true).filter((p) => /cliffs|ground|aurora/.test(p))).toEqual([]);
  });
});

describe('files that do not match the manifest', () => {
  it('a rock file of another length is refused, not read as rock', () => {
    const meta = manifest.base.arch;
    if (!meta) throw new Error('no arch');
    const b = readFileSync(`public/world/${meta.file}`);
    const buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
    expect(() => decodeArch(buf, meta)).not.toThrow();
    expect(() => decodeArch(buf, { ...meta, tris: meta.tris - 1 })).toThrow(/arch\.bin: \d+ bytes/);
    expect(() => decodeArch(buf.slice(0, 1000), meta)).toThrow(/arch\.bin: 1000 bytes/);
  });
});

describe('the packed cloud texture', () => {
  it('unpacks to weather.bin, byte for byte', () => {
    const packed = inflateSync(readFileSync('public/world/clouds/weather-packed.bin'));
    const plain = readFileSync('public/world/clouds/weather.bin');
    expect(Buffer.compare(Buffer.from(unpackPlanes(new Uint8Array(packed), 512)), plain)).toBe(0);
  });
});
