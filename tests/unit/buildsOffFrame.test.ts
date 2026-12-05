import type { WebGPURenderer } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { buildsOffFrame } from '../../src/render/pipeline';

// S1 (s45): a scene object's pipeline is asked for asynchronously (never a mid-frame build); full-screen passes are not
describe('builds off the frame', () => {
  const fake = () => {
    const calls: { ro: unknown; async: boolean }[] = [];
    let resolveLast: () => void = () => undefined;
    const pipes = {
      updateForRender(ro: unknown) {
        calls.push({ ro, async: false });
      },
      getForRender(ro: unknown, promises: Promise<unknown>[]) {
        calls.push({ ro, async: true });
        promises.push(new Promise<void>((r) => (resolveLast = r)));
      },
    };
    const renderer = { _pipelines: pipes, _renderObjectFunction: null } as unknown as WebGPURenderer;
    return { renderer, pipes, calls, resolve: () => resolveLast() };
  };

  it('builds a scene object asynchronously and counts it until it is ready', async () => {
    const f = fake();
    const pending = buildsOffFrame(f.renderer);
    f.pipes.updateForRender({ object: { isMesh: true } });
    expect(f.calls[0]?.async).toBe(true);
    expect(pending.size).toBe(1);
    f.resolve();
    await new Promise((r) => setTimeout(r, 0));
    expect(pending.size).toBe(0);
  });

  it('leaves full-screen passes as they were', () => {
    const f = fake();
    const pending = buildsOffFrame(f.renderer);
    f.pipes.updateForRender({ object: { isQuadMesh: true } });
    expect(f.calls[0]?.async).toBe(false);
    expect(pending.size).toBe(0);
  });
});
