import { type Camera, Frustum, type InstancedBufferAttribute, Matrix4, Sphere, Vector3 } from 'three/webgpu';

/**
 * s51 (speed): the plants were drawn over the whole cove, every instance through the vertex shader (they are lit per
 * vertex) whether in view or behind the camera. Each shape's instances are grouped into square cells; every frame only
 * the cells in view and within reach are copied to the front of the instance buffer and drawn. The plants that show
 * are the same ones, in the same places: only plants the camera cannot see are left out.
 */

/** A cell's side, m (three x, z). */
export const CELL_M = 20;
/** Added to a cell's bounds: a plant's height, its lean in the wind, a flower's stalk (m). */
export const CELL_PAD = 4;

export interface Cells {
  /** inst0 (x, y, z, yaw) and inst1 per instance, cell by cell */
  a0: Float32Array;
  a1: Float32Array;
  /** each instance's index in the arrays it came from */
  order: Uint32Array;
  /** per cell: its instances [start, end) */
  start: Uint32Array;
  end: Uint32Array;
  /** per cell: a bounding sphere x, y, z, r (three) */
  sphere: Float32Array;
}

/** Pure: instances grouped by cell, each cell keeping the instances' own order. */
export function groupByCell(a0: Float32Array, a1: Float32Array, n: number, cell = CELL_M, pad = CELL_PAD): Cells {
  const byKey = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const key = `${Math.floor((a0[i * 4] as number) / cell)},${Math.floor((a0[i * 4 + 2] as number) / cell)}`;
    let list = byKey.get(key);
    if (!list) {
      list = [];
      byKey.set(key, list);
    }
    list.push(i);
  }
  const lists = [...byKey.values()];
  const out: Cells = {
    a0: new Float32Array(n * 4),
    a1: new Float32Array(n * 4),
    order: new Uint32Array(n),
    start: new Uint32Array(lists.length),
    end: new Uint32Array(lists.length),
    sphere: new Float32Array(lists.length * 4),
  };
  let w = 0;
  for (const [c, list] of lists.entries()) {
    out.start[c] = w;
    let [x0, y0, z0, x1, y1, z1] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const i of list) {
      out.a0.set(a0.subarray(i * 4, i * 4 + 4), w * 4);
      out.a1.set(a1.subarray(i * 4, i * 4 + 4), w * 4);
      out.order[w] = i;
      const [x, y, z] = [a0[i * 4] as number, a0[i * 4 + 1] as number, a0[i * 4 + 2] as number];
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      z0 = Math.min(z0, z);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
      z1 = Math.max(z1, z);
      w++;
    }
    out.end[c] = w;
    out.sphere.set(
      [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + pad],
      c * 4,
    );
  }
  return out;
}

/** Pure: only the instances whose own index is below `keep` (the tier's share), cells and order kept. */
export function keepFirst(cells: Cells, keep: number): Cells {
  const n = cells.order.reduce((s, o) => s + (o < keep ? 1 : 0), 0);
  const out: Cells = {
    a0: new Float32Array(n * 4),
    a1: new Float32Array(n * 4),
    order: new Uint32Array(n),
    start: new Uint32Array(cells.start.length),
    end: new Uint32Array(cells.end.length),
    sphere: cells.sphere,
  };
  let w = 0;
  for (let c = 0; c < cells.start.length; c++) {
    out.start[c] = w;
    for (let j = cells.start[c] as number; j < (cells.end[c] as number); j++) {
      if ((cells.order[j] as number) >= keep) continue;
      out.a0.set(cells.a0.subarray(j * 4, j * 4 + 4), w * 4);
      out.a1.set(cells.a1.subarray(j * 4, j * 4 + 4), w * 4);
      out.order[w] = cells.order[j] as number;
      w++;
    }
    out.end[c] = w;
  }
  return out;
}

/** The camera's view, worked out once a frame for every shape. */
export class PlantView {
  readonly frustum = new Frustum();
  readonly eye = new Vector3();
  private readonly m = new Matrix4();
  constructor(private readonly camera: Camera) {}
  update(): void {
    const c = this.camera;
    c.updateMatrixWorld();
    this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const r = c as Camera & { reversedDepth?: boolean };
    this.frustum.setFromProjectionMatrix(this.m, c.coordinateSystem, r.reversedDepth === true);
    this.eye.setFromMatrixPosition(c.matrixWorld);
  }
}

const _s = new Sphere();

/** One shape's instance buffers, filled with the cells in view. */
export class CellCuller {
  private cur: Cells;
  private shown: Uint8Array;
  private fresh = true;
  private count = 0;

  constructor(
    private readonly full: Cells,
    private readonly live0: InstancedBufferAttribute,
    private readonly live1: InstancedBufferAttribute,
    /** a plant past this (m) is shrunk to nothing by the shader: its cell is left out */
    private readonly reach: number,
  ) {
    this.cur = full;
    this.shown = new Uint8Array(full.start.length);
  }

  /** the instances this tier keeps, every cell (checks only) */
  get kept(): Cells {
    return this.cur;
  }

  /** The tier's share: the first `keep` instances by their own index (as before s51). */
  setKeep(keep: number): void {
    this.cur = keepFirst(this.full, keep);
    this.fresh = true;
  }

  /** The instances to draw this frame; the buffers are rewritten only when the cells in view change. */
  update(view: PlantView | null): number {
    const cur = this.cur;
    let changed = this.fresh;
    for (let c = 0; c < cur.start.length; c++) {
      let on = 1;
      if (view) {
        _s.center.set(cur.sphere[c * 4] as number, cur.sphere[c * 4 + 1] as number, cur.sphere[c * 4 + 2] as number);
        _s.radius = cur.sphere[c * 4 + 3] as number;
        on = _s.center.distanceTo(view.eye) - _s.radius < this.reach && view.frustum.intersectsSphere(_s) ? 1 : 0;
      }
      if (on !== this.shown[c]) {
        this.shown[c] = on;
        changed = true;
      }
    }
    if (!changed) return this.count;
    this.fresh = false;
    const a0 = this.live0.array as Float32Array;
    const a1 = this.live1.array as Float32Array;
    let w = 0;
    for (let c = 0; c < cur.start.length; c++) {
      if (!this.shown[c]) continue;
      const [s, e] = [cur.start[c] as number, cur.end[c] as number];
      if (e === s) continue;
      a0.set(cur.a0.subarray(s * 4, e * 4), w * 4);
      a1.set(cur.a1.subarray(s * 4, e * 4), w * 4);
      w += e - s;
    }
    this.count = w;
    if (w > 0)
      for (const a of [this.live0, this.live1]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, w * 4);
        a.needsUpdate = true;
      }
    return w;
  }
}
