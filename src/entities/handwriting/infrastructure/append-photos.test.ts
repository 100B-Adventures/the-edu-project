import { InkTooLargeError } from '@/shared/components/drawing/utils/export-image';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { appendPhotosToInk } from './append-photos';

const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
const ink = new Blob(['ink'], { type: 'image/png' });

describe('appendPhotosToInk', () => {
  const close = vi.fn();
  const draws: number[][] = [];
  const sizes: number[] = [];
  let pixels = new Uint8ClampedArray();
  let blobBytes: (width: number) => number;

  beforeEach(() => {
    close.mockClear();
    draws.length = 0;
    sizes.length = 0;
    blobBytes = () => 10;
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async (source: Blob, options?: { resizeWidth: number }) =>
        source === ink
          ? { width: 364, height: 700, close }
          : {
              width: options!.resizeWidth,
              height: options!.resizeWidth * 1.5,
              close,
            }
      )
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: (_: unknown, ...args: number[]) => draws.push(args),
      fillRect: vi.fn(),
      getImageData: () => ({
        data: (pixels = new Uint8ClampedArray([11, 130, 250, 255])),
      }),
      putImageData: vi.fn(),
    } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
      function (this: HTMLCanvasElement, callback: BlobCallback) {
        sizes.push(this.width);
        callback({ size: blobBytes(this.width) } as Blob);
      }
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  test('사진을 필기 아래에 차례로, 다시 늘이지 않고 붙이고 비트맵은 모두 닫는다', async () => {
    await appendPhotosToInk(ink, [file, file]);
    // 사진 두 장을 줄여 읽기(2) -> 필기(폭 728) -> 사진 두 장 1:1
    expect(draws.slice(2)).toEqual([
      [0, 0, 728, 1400],
      [0, 1400],
      [0, 2492],
    ]);
    expect([...pixels]).toEqual([0, 120, 240, 255]);
    expect(close).toHaveBeenCalledTimes(3);
  });

  test('브라우저가 resizeWidth 를 무시해도 사진 전체를 목표 폭으로 줄여 그린다', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 3000, height: 4500, close }))
    );
    await appendPhotosToInk(null, [file]);
    expect(draws).toEqual([
      [0, 0, 728, 1092],
      [0, 0],
    ]);
    expect(sizes).toEqual([728]);
  });

  test('필기가 없으면 사진부터 시작한다', async () => {
    await appendPhotosToInk(null, [file]);
    expect(draws.at(-1)).toEqual([0, 0]);
  });

  test('상한을 넘으면 폭을 줄여 다시 만든다', async () => {
    blobBytes = (width) => (width > 600 ? 9_000_000 : 1_000);
    await appendPhotosToInk(null, [file]);
    expect(sizes).toEqual([728, 640, 560]);
  });

  test('가장 좁혀도 넘으면 사진을 줄여 달라고 알린다', async () => {
    blobBytes = () => 9_000_000;
    await expect(appendPhotosToInk(null, [file])).rejects.toBeInstanceOf(
      InkTooLargeError
    );
  });
});
