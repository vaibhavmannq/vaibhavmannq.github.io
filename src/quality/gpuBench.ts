/**
 * s63 (owner: the GPU's speed decides, not its brand): a short fixed workload timed on the GPU's own queue at load, for
 * the quality choices that are decided once (quality/gpu.ts: the live shadow cascades, the strong GPU's looks). A
 * compute pass of `ITER` dependent multiply-adds and sines per invocation over 2^20 invocations, ~2 GFLOP: long enough
 * that the submit's own latency (~0.1-0.5 ms) is small beside it on this laptop. Run once untimed (the pipeline and the
 * clocks warm up), then RUNS times; the fastest run counts (a busy moment only makes a run slower). Raw WebGPU: three's
 * shader cache never sees it. Never longer than `timeoutMs`: a GPU that cannot answer in time is measured as null.
 */
const ITER = 256;
const GROUPS = 16384; // × 64 = 2^20 invocations
const RUNS = 3;

const WGSL = /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> out: array<f32>;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  var x = f32(id.x) * 1e-6;
  var y = 0.5;
  for (var i = 0u; i < ${ITER}u; i = i + 1u) {
    x = fma(x, 1.0001, y);
    y = sin(x) * 0.5 + y * 0.5;
  }
  out[id.x] = x + y;
}`;

/** Minimal slice of the WebGPU device this needs (lib.dom has no WebGPU types here). */
interface BenchDevice {
  createShaderModule(d: { code: string }): unknown;
  createComputePipeline(d: { layout: 'auto'; compute: { module: unknown; entryPoint: string } }): {
    getBindGroupLayout(i: number): unknown;
  };
  createBuffer(d: { size: number; usage: number }): { destroy(): void };
  createBindGroup(d: { layout: unknown; entries: { binding: number; resource: { buffer: unknown } }[] }): unknown;
  createCommandEncoder(): {
    beginComputePass(): {
      setPipeline(p: unknown): void;
      setBindGroup(i: number, g: unknown): void;
      dispatchWorkgroups(x: number): void;
      end(): void;
    };
    finish(): unknown;
  };
  queue: { submit(b: unknown[]): void; onSubmittedWorkDone(): Promise<void> };
}

const STORAGE = 0x80; // GPUBufferUsage.STORAGE

/** The fastest of RUNS timed runs, ms; null on an error or past `timeoutMs`. */
export async function benchGpu(device: BenchDevice | undefined, timeoutMs = 1500): Promise<number | null> {
  if (!device) return null;
  const run = async (): Promise<number | null> => {
    const module = device.createShaderModule({ code: WGSL });
    const pipeline = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main' } });
    const buffer = device.createBuffer({ size: GROUPS * 64 * 4, usage: STORAGE });
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer } }],
    });
    const once = async (): Promise<number> => {
      const enc = device.createCommandEncoder();
      const pass = enc.beginComputePass();
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.dispatchWorkgroups(GROUPS);
      pass.end();
      const t0 = performance.now();
      device.queue.submit([enc.finish()]);
      await device.queue.onSubmittedWorkDone();
      return performance.now() - t0;
    };
    try {
      await once();
      let best = Number.POSITIVE_INFINITY;
      for (let i = 0; i < RUNS; i++) best = Math.min(best, await once());
      return best;
    } finally {
      buffer.destroy();
    }
  };
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), timeoutMs));
  return Promise.race([run().catch(() => null), timeout]);
}
