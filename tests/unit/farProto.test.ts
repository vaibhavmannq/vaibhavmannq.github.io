import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { bakeGrove, decodeGrove, farProto } from '../../src/world/grove';
import { createHeightSampler } from '../../src/world/heights';
import { approachWoods } from '../../src/world/inlet';

// s67: at full detail move 4's woods were 1.2 M triangles and dropped the approach from 60 to 35 fps on the laptop
it("the approach's woods stay light: far models, under 160 k triangles", () => {
  const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
  const hb = readFileSync('public/world/base/heights.bin');
  const h = createHeightSampler(
    new Uint16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2),
    json('public/world/base/base.json').heights,
  );
  const gb = readFileSync('public/world/stops/cove/grove.bin');
  const meta = json('public/world/base/base.json').grove;
  const { protos } = decodeGrove(new Uint8Array(gb).buffer, meta);
  const far = protos.map((p, k) => farProto(p, k === 3));
  for (const [k, p] of far.entries()) {
    expect(p.cardDepth.length).toBeGreaterThan(10);
    expect(p.cardDepth.length).toBeLessThan((protos[k]?.cardDepth.length ?? 0) * 0.3);
    for (const i of p.woodIndex) expect(i).toBeLessThan(p.woodPos.length / 3);
  }
  const g = bakeGrove({ instances: approachWoods(h), protos: far }, h);
  expect(g.index.length / 3).toBeLessThan(160_000);
});
