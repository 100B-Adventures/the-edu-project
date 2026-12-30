import { handwritingRepository } from '@/entities/handwriting';
import { resolveLayout } from '@/entities/handwriting/infrastructure/handwriting.repository';
import { legacyPhotoObject } from '@/shared/components/drawing/lib/ink-document';
import { loadPhotoBitmap } from '@/shared/components/drawing/lib/load-photo-image';
import type { Stroke } from '@/shared/components/drawing/types';
import { exportStrokesToDataURL } from '@/shared/components/drawing/utils/export-image';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/shared/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api')>()),
  api: { private: { post, get: vi.fn() } },
}));

const stroke = (id: string, width: number, height: number): Stroke => ({
  id,
  pageNumber: 0,
  tool: 'pen',
  color: '#000',
  size: 3,
  points: [
    { x: 0.1, y: 0.1 },
    { x: 0.5, y: 0.99 },
  ],
  layoutWidth: width,
  layoutHeight: height,
});

/** 옛 전체 폭 획(1000×560) 위에 반쪽 폭(480×640)으로 이어 쓴 판. 새 획은 1000/480 배로 그려진다. */
const MIXED = [stroke('old', 1000, 560), stroke('new', 480, 640)];
const MIXED_HEIGHT = Math.round((640 * 1000) / 480);

const stubCanvas = () => {
  const sizes: { width: number; height: number }[] = [];
  const context = {
    scale: vi.fn(),
    fillRect: vi.fn(),
    clearRect: vi.fn(),
    fill: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    drawImage: vi.fn(),
    fillStyle: '',
    globalAlpha: 1,
  };
  vi.stubGlobal('Path2D', class {});
  vi.stubGlobal('devicePixelRatio', 1);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    done
  ) {
    sizes.push({ width: this.width, height: this.height });
    // jsdom 의 Blob 에는 arrayBuffer 가 없다(저장은 올리기 전에 해시를 잰다).
    done(
      Object.assign(new Blob(['png'], { type: 'image/png' }), {
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(3)),
      })
    );
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(
    function (this: HTMLCanvasElement) {
      sizes.push({ width: this.width, height: this.height });
      return 'data:';
    }
  );
  return sizes;
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('#916 B1 폭이 다른 획이 섞인 필기의 저장 종이 높이', () => {
  it('B1-1 저장 레이아웃 높이는 가장 넓은 폭으로 키운 획까지 담는다(순서와 무관)', () => {
    const expected = { layoutWidth: 1000, layoutHeight: MIXED_HEIGHT };
    expect(resolveLayout(MIXED)).toEqual(expected);
    expect(resolveLayout([...MIXED].reverse())).toEqual(expected);
  });

  it('B1-2 폭이 하나뿐인 필기는 결과가 그대로다', () => {
    expect(
      resolveLayout([stroke('a', 760, 640), stroke('b', 760, 900)])
    ).toEqual({ layoutWidth: 760, layoutHeight: 900 });
  });

  describe('저장 그림', () => {
    let sizes: ReturnType<typeof stubCanvas>;
    beforeEach(() => {
      sizes = stubCanvas();
    });

    it('B1-3 크기를 안 넘긴 내보내기(풀이 공유·AI 코치·노트 편집기 공용)도 잘리지 않는다', () => {
      exportStrokesToDataURL(MIXED, { scale: 1 });
      expect(sizes).toEqual([{ width: 1000, height: MIXED_HEIGHT }]);
    });

    it('B1-4 풀이노트 저장(PNG 만)은 그 높이의 그림을 올리고 같은 크기를 서버에 알린다', async () => {
      post.mockResolvedValue({
        data: {
          mediaAssetList: [
            { id: 7, mediaId: 'm', uploadUrl: 'https://r2/put', headers: {} },
          ],
        },
      });
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
      const saved = await handwritingRepository.uploadHandwriting({
        strokes: MIXED,
        pngOnly: true,
      });
      expect(saved).toMatchObject({
        pngMediaId: 7,
        layoutWidth: 1000,
        layoutHeight: MIXED_HEIGHT,
      });
      // 2배 배율은 총 화소 상한(500만)에 걸려 조금 낮아진다. 비율만 본다.
      expect(sizes[0]!.height / sizes[0]!.width).toBeCloseTo(
        MIXED_HEIGHT / 1000,
        2
      );
    });
  });

  it('B1-5 옛 배경 사진의 자리도 같은 종이 높이로 잡는다', () => {
    const photo = legacyPhotoObject({
      dataUrl: 'data:,',
      ar: 1,
      strokes: MIXED,
      id: 'p',
    });
    // contain: 종이 비율 1.333 > 사진 비율 1 이라 폭을 다 쓰고 세로 가운데
    expect(photo.w).toBeCloseTo(1);
    expect(photo.y).toBeCloseTo((MIXED_HEIGHT / 1000 - 1) / 2, 2);
  });
});

describe('#916 화면이 먼저 받은 서버 사진을 다시 읽기', () => {
  it('CORS-1 <img> 가 남긴 캐시를 쓰지 않고 새로 받는다', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(new Blob()),
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({}));
    await loadPhotoBitmap({
      id: 'p',
      mediaId: 'm',
      x: 0,
      y: 0,
      w: 1,
      ar: 1,
      src: 'https://r2/photo.jpg',
    });
    expect(fetchMock).toHaveBeenCalledWith('https://r2/photo.jpg', {
      cache: 'reload',
    });
  });
});
