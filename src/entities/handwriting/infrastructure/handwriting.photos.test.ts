import type { PhotoObject, Stroke } from '@/shared/components/drawing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('@/shared/api', () => ({
  api: { private: { post: (...args: unknown[]) => post(...args) } },
}));
// jsdom 의 Blob 은 arrayBuffer 가 없어 같은 모양의 값을 돌려준다.
const fakePng = () =>
  ({
    size: 3,
    type: 'image/png',
    arrayBuffer: async () => new ArrayBuffer(3),
  }) as unknown as Blob;
vi.mock('@/shared/components/drawing', () => ({
  exportInkToBlob: vi.fn(async () => fakePng()),
  exportStrokesToBlob: vi.fn(async () => fakePng()),
}));
vi.mock('@/shared/components/drawing/lib/load-photo-image', () => ({
  loadPhotoBitmap: vi.fn(async () => ({}) as ImageBitmap),
}));

const stroke = (id: string): Stroke =>
  ({
    id,
    tool: 'pen',
    color: '#000',
    size: 2,
    points: [{ x: 0.1, y: 0.1, p: 0.5 }],
  }) as unknown as Stroke;

const photo = (id: string, mediaId: string | null): PhotoObject => ({
  id,
  mediaId,
  x: 0.1,
  y: 0.2,
  w: 0.6,
  ar: 0.75,
  src: 'blob:x',
});

describe('PR-4 풀이 사진 — 획 JSON 에 사진 개체 메타', () => {
  beforeEach(() => post.mockReset());

  it('TC-320-14a 사진이 없는 판은 v1 그대로, 사진이 있으면 v2 와 photos(좌표·mediaId·겹침 순서)가 실린다', async () => {
    const { buildStrokesPayload } = await import('./handwriting.repository');
    const plain = buildStrokesPayload([stroke('a')]);
    expect(plain.schemaVersion).toBe(1);
    expect(plain.photos).toBeUndefined();
    const withPhotos = buildStrokesPayload(
      [stroke('a')],
      [photo('p1', 'm1'), photo('p2', 'm2')]
    );
    expect(withPhotos.schemaVersion).toBe(2);
    expect(withPhotos.photos).toEqual([
      { id: 'p1', mediaId: 'm1', x: 0.1, y: 0.2, w: 0.6, ar: 0.75, z: 0 },
      { id: 'p2', mediaId: 'm2', x: 0.1, y: 0.2, w: 0.6, ar: 0.75, z: 1 },
    ]);
  });

  it('TC-320-14b 아직 올라가지 않은 사진(mediaId 없음)은 판에 싣지 않는다(고른 표시·임시 주소·바이트도 없다)', async () => {
    const { buildStrokesPayload } = await import('./handwriting.repository');
    const payload = buildStrokesPayload([], [photo('p1', null)]);
    expect(payload.photos).toBeUndefined();
    expect(payload.schemaVersion).toBe(1);
    const stored = buildStrokesPayload([], [photo('p1', 'm1')]).photos?.[0];
    expect(Object.keys(stored ?? {}).sort()).toEqual(
      ['ar', 'id', 'mediaId', 'w', 'x', 'y', 'z'].sort()
    );
  });

  it('TC-320-14c 획 동의가 없는 제출(pngOnly)은 PNG 한 장만 올리고 사진 메타(photos)·획 파일은 올리지 않는다', async () => {
    post.mockResolvedValue({
      data: {
        mediaAssetList: [
          { id: 1, mediaId: 'png', uploadUrl: 'https://u/png', headers: {} },
        ],
      },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true }))
    );
    const { handwritingRepository } = await import('./handwriting.repository');
    const ref = await handwritingRepository.uploadHandwriting({
      strokes: [stroke('a')],
      photos: [photo('p1', 'm1')],
      pngOnly: true,
    });
    const body = post.mock.calls[0]?.[1] as {
      mediaAssetList: Array<{ fileName: string }>;
    };
    expect(body.mediaAssetList).toHaveLength(1);
    expect(body.mediaAssetList[0]?.fileName).toBe('handwriting.png');
    expect(ref.strokesMediaId).toBeNull();
    expect(ref.strokesDeferred).toBe(false);
    expect(ref.schemaVersion).toBe(1);
    vi.unstubAllGlobals();
  });
});
