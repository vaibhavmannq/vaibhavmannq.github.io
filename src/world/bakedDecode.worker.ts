/// <reference lib="webworker" />
// Decodes a baked light map (webp) to raw RGBA bytes off the main thread. On the main thread the canvas read-back
// waited for the GPU and froze the frame 0.3-1.6 s for each hour that joined after the loading screen (s55: in move 1
// of a visitor who pressed Go on at once). Same calls as before (no colour conversion, no premultiply): same bytes.

import { fetchFile, OPTIONAL } from '../assets/loader';

export interface BakedDecodeRequest {
  id: number;
  /** the map itself, or its address */
  file: Blob | string;
}

export type BakedDecodeReply =
  | { id: number; width: number; height: number; data: Uint8ClampedArray }
  | { id: number; error: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = async (event: MessageEvent<BakedDecodeRequest>) => {
  const { id, file } = event.data;
  try {
    const bmp = await createImageBitmap(typeof file === 'string' ? await fetchFile(file, OPTIONAL) : file, {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    });
    const canvas = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('no 2d context in the worker');
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    scope.postMessage({ id, width: canvas.width, height: canvas.height, data } satisfies BakedDecodeReply, [
      data.buffer,
    ]);
  } catch (error) {
    scope.postMessage({ id, error: String(error) } satisfies BakedDecodeReply);
  }
};
