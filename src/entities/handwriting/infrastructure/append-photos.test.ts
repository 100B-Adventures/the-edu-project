import { afterEach, describe, expect, test, vi } from 'vitest';

import { appendPhotosToPaper } from './append-photos';

const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
const paper = { w: 1000, h: 1400 };

describe('appendPhotosToPaper', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('여러 장을 획 아래에 차례로 붙이고 한 장도 빠뜨리지 않는다', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue({ width: 300, height: 400 })
    );
    const result = await appendPhotosToPaper([file, file], paper, true);
    expect(result.images.map((image) => image.y)).toEqual([1.4, 2.733]);
    expect(result.paper).toEqual({ w: 1000, h: 4066 });
  });

  test('사진만이면 위에 빈 종이를 남기지 않는다', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue({ width: 100, height: 100 })
    );
    const result = await appendPhotosToPaper([file], paper, false);
    expect(result.images[0]!.y).toBe(0);
    expect(result.paper.h).toBe(1000);
  });

  test('사진이 없으면 종이 그대로다', async () => {
    const result = await appendPhotosToPaper([], paper, true);
    expect(result).toEqual({ images: [], paper });
  });
});
