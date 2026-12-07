import { InstancedBufferAttribute, PerspectiveCamera } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { flowerClump, indexShape, tallTuft } from '../../src/world/meadow';
import { CellCuller, groupByCell, keepFirst, PlantView } from '../../src/world/plantCells';

/** n plants on a line along three x, 0..len m, each its index in inst1.x */
function line(n: number, len: number) {
  const a0 = new Float32Array(n * 4);
  const a1 = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    a0.set([(i / n) * len, 0, -5, 0], i * 4);
    a1.set([i, 0, 0, 0], i * 4);
  }
  return { a0, a1 };
}

describe('the plants drawn by index (s51)', () => {
  it('keeps every triangle with the same corners and values, from fewer vertices', () => {
    for (const shape of [tallTuft(), flowerClump(1)]) {
      const ix = indexShape(shape);
      expect(ix.index.length).toBe(shape.pos.length / 3);
      expect(ix.bend.length).toBeLessThan(shape.bend.length);
      for (let i = 0; i < ix.index.length; i++) {
        const k = ix.index[i] as number;
        for (let c = 0; c < 3; c++) expect(ix.pos[k * 3 + c]).toBe(Math.fround(shape.pos[i * 3 + c] as number));
        expect(ix.bend[k]).toBe(Math.fround(shape.bend[i] as number));
        expect(ix.part[k]).toBe(Math.fround(shape.part[i] as number));
      }
    }
  });
});

describe('the plants in view (s51)', () => {
  it('groups every instance into cells, none lost, each inside its cell’s sphere', () => {
    const { a0, a1 } = line(500, 300);
    const cells = groupByCell(a0, a1, 500);
    expect(cells.order.length).toBe(500);
    expect(new Set(cells.order).size).toBe(500);
    for (let c = 0; c < cells.start.length; c++)
      for (let j = cells.start[c] as number; j < (cells.end[c] as number); j++) {
        const d = Math.hypot(
          (cells.a0[j * 4] as number) - (cells.sphere[c * 4] as number),
          (cells.a0[j * 4 + 1] as number) - (cells.sphere[c * 4 + 1] as number),
          (cells.a0[j * 4 + 2] as number) - (cells.sphere[c * 4 + 2] as number),
        );
        expect(d).toBeLessThanOrEqual(cells.sphere[c * 4 + 3] as number);
      }
  });

  it('keeps the same plants per tier as before (the first `keep` by their own index)', () => {
    const { a0, a1 } = line(500, 300);
    const kept = keepFirst(groupByCell(a0, a1, 500), 200);
    expect([...kept.order].sort((x, y) => x - y)).toEqual([...Array(200).keys()]);
  });

  it('draws only the cells the camera sees, and all of them without a camera', () => {
    const { a0, a1 } = line(500, 300);
    const cells = groupByCell(a0, a1, 500);
    const live0 = new InstancedBufferAttribute(cells.a0.slice(), 4);
    const live1 = new InstancedBufferAttribute(cells.a1.slice(), 4);
    const culler = new CellCuller(cells, live0, live1, 170);
    expect(culler.update(null)).toBe(500);
    // at the line's start, looking along -z past x = 0: only the first cells
    const cam = new PerspectiveCamera(40, 1, 0.1, 1000);
    cam.position.set(0, 1.5, 10);
    cam.lookAt(0, 0, -5);
    cam.updateProjectionMatrix();
    const view = new PlantView(cam);
    view.update();
    const n = culler.update(view);
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(150);
    // everything drawn is a plant from the cells in view, and every plant in view is drawn
    const drawn = new Set<number>();
    for (let i = 0; i < n; i++) drawn.add((live1.array as Float32Array)[i * 4] as number);
    for (let i = 0; i < 500; i++) {
      const x = (i / 500) * 300;
      if (Math.abs(x) < 3) expect(drawn.has(i)).toBe(true);
    }
    // past reach: none
    cam.position.set(0, 1.5, 400);
    cam.lookAt(0, 0, -5);
    view.update();
    expect(culler.update(view)).toBe(0);
  });
});
