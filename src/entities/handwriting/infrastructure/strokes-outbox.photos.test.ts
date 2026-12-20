import type { PhotoObject, Stroke } from '@/shared/components/drawing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createMemoryStore,
  enqueueStrokes,
  flushStrokesOutbox,
  setOutboxStore,
} from './strokes-outbox';

const uploadStrokesObject = vi.fn();
const attachStrokes = vi.fn();
vi.mock('./handwriting.repository', () => ({
  handwritingRepository: {
    uploadStrokesObject: (...args: unknown[]) => uploadStrokesObject(...args),
    attachStrokes: (...args: unknown[]) => attachStrokes(...args),
  },
}));

const photo = (id: string, mediaId: string | null): PhotoObject => ({
  id,
  mediaId,
  x: 0.1,
  y: 0.2,
  w: 0.6,
  ar: 0.75,
  src: 'blob:keep-out',
  bytes: 1234,
});

describe('PR-4 풀이 사진 — 획 재첨부 보관함', () => {
  beforeEach(() => {
    uploadStrokesObject.mockReset();
    attachStrokes.mockReset();
    setOutboxStore(createMemoryStore());
  });

  it('TC-320-14d 획 업로드가 밀려 보관함으로 가도 사진 개체 메타(mediaId·자리)가 같이 가고 임시 주소·바이트는 남기지 않는다', async () => {
    const strokes = [{ id: 's' }] as unknown as Stroke[];
    await enqueueStrokes(7, strokes, [photo('p1', 'm1'), photo('p2', null)]);
    uploadStrokesObject.mockResolvedValue({ strokesMediaId: 1 });
    attachStrokes.mockResolvedValue({ strokesPending: false });
    expect(await flushStrokesOutbox()).toBe(1);
    expect(uploadStrokesObject).toHaveBeenCalledWith(strokes, [
      { id: 'p1', mediaId: 'm1', x: 0.1, y: 0.2, w: 0.6, ar: 0.75 },
    ]);
  });
});
