import {
  type PhotoObject,
  type Stroke,
  useStrokes,
} from '@/shared/components/drawing';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { saveInkVersion } from './note-ink';

const mocks = vi.hoisted(() => ({ saveVersion: vi.fn() }));

vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: { saveVersion: mocks.saveVersion, versions: vi.fn() },
}));

const stroke = (id: string): Stroke => ({
  id,
  pageNumber: 1,
  points: [
    { x: 0.1, y: 0.1 },
    { x: 0.2, y: 0.2 },
  ],
  color: '#000000',
  size: 2,
  tool: 'pen',
});

const photoObject = (mediaId: string | null = 'media-photo'): PhotoObject => ({
  id: 'p1',
  mediaId,
  x: 0.1,
  y: 0.1,
  w: 0.6,
  ar: 0.75,
  ...(mediaId ? {} : { src: 'data:image/jpeg;base64,QUJD', legacy: true }),
});

const run = (source: string, strokes: Stroke[], photos?: PhotoObject[]) => {
  const uploadDrawing = vi.fn().mockResolvedValue({ mediaId: 'media-ink' });
  return {
    uploadDrawing,
    done: saveInkVersion({
      nodeId: 12,
      pageId: 91,
      source,
      text: '',
      strokes,
      photos,
      paper: { w: 800, h: 1200 },
      uploadDrawing,
    }),
  };
};

describe('노트 상세 펜 저장(note-ink)', () => {
  beforeEach(() => {
    mocks.saveVersion.mockReset();
    mocks.saveVersion.mockResolvedValue({ id: 5, versionNo: 2 });
  });

  it('T-INK-SAVE-1 펜으로 쓴 노트는 지금 획으로 그림을 다시 만들어 mediaId 를 같이 보낸다', async () => {
    const { uploadDrawing, done } = run('PEN', [stroke('a')]);
    await done;
    expect(uploadDrawing).toHaveBeenCalledTimes(1);
    expect(mocks.saveVersion).toHaveBeenCalledWith(
      12,
      91,
      expect.any(String),
      'media-ink',
      undefined
    );
  });

  it('T-INK-SAVE-2 사진 노트는 원본을 덮어쓰지 않도록 그림을 올리지도 mediaId 를 보내지도 않는다', async () => {
    const { uploadDrawing, done } = run('UPLOAD', [stroke('a')]);
    await done;
    expect(uploadDrawing).not.toHaveBeenCalled();
    expect(mocks.saveVersion).toHaveBeenCalledWith(
      12,
      91,
      expect.any(String),
      undefined,
      undefined
    );
  });

  it('T-INK-SAVE-3 선생님이 넣은 쪽은 mediaId 를 보내지 않는다(보내면 400)', async () => {
    const { uploadDrawing, done } = run('TEACHER', [stroke('a')]);
    await done;
    expect(uploadDrawing).not.toHaveBeenCalled();
    expect(mocks.saveVersion.mock.calls[0]?.[3]).toBeUndefined();
  });

  it('T-INK-SAVE-4 지운 획은 다시 만드는 그림에 들어가지 않는다', async () => {
    const { result } = renderHook(() => useStrokes());
    act(() => {
      result.current.addStroke(stroke('keep'));
      result.current.addStroke(stroke('gone'));
    });
    act(() => result.current.eraseStrokes(['gone']));
    const { uploadDrawing, done } = run('PEN', result.current.strokes);
    await done;
    const sent = (uploadDrawing.mock.calls[0]?.[0] as { strokes: Stroke[] })
      .strokes;
    expect(sent.map((s) => s.id)).toEqual(['keep']);
    const handwriting = JSON.parse(
      mocks.saveVersion.mock.calls[0]?.[2] as string
    );
    expect(handwriting.strokes.map((s: Stroke) => s.id)).toEqual(['keep']);
  });

  it('T-INK-SAVE-5 거절: 획을 전부 지우면 올릴 그림이 없어 mediaId 없이 필기만 남긴다', async () => {
    const { uploadDrawing, done } = run('PEN', []);
    await done;
    expect(uploadDrawing).not.toHaveBeenCalled();
    expect(mocks.saveVersion.mock.calls[0]?.[3]).toBeUndefined();
  });

  it('T-INK-PHOTO-1 직접 쓴 쪽에 붙인 사진은 획이 없어도 합성해 올리고 판 JSON v2 에 mediaId 로 싣는다(새 쪽을 만들지 않는다)', async () => {
    const photo = photoObject();
    const { uploadDrawing, done } = run('PEN', [], [photo]);
    await done;
    expect(uploadDrawing).toHaveBeenCalledWith({
      strokes: [],
      photos: [photo],
      paper: { w: 800, h: 1200 },
      urls: undefined,
    });
    const saved = JSON.parse(mocks.saveVersion.mock.calls[0]?.[2] as string);
    expect(saved.v).toBe(2);
    expect(saved.paper).toEqual({ w: 800, h: 1200 });
    expect(saved.photos).toEqual([
      {
        id: 'p1',
        mediaId: 'media-photo',
        x: 0.1,
        y: 0.1,
        w: 0.6,
        ar: 0.75,
        z: 0,
      },
    ]);
    expect(saved.paperPhoto).toBeUndefined();
    expect(mocks.saveVersion).toHaveBeenCalledWith(
      12,
      91,
      expect.any(String),
      'media-ink',
      undefined
    );
  });

  it('T-INK-PHOTO-2 사진 노트에는 사진을 붙여도 원본을 덮어쓰지 않아 그림을 올리지 않지만, 사진 개체는 판 JSON 에 남긴다(12-19 QA UF-66 1054)', async () => {
    const { uploadDrawing, done } = run('UPLOAD', [], [photoObject()]);
    await done;
    expect(uploadDrawing).not.toHaveBeenCalled();
    expect(
      JSON.parse(mocks.saveVersion.mock.calls[0]?.[2] as string).photos
    ).toEqual([
      {
        id: 'p1',
        mediaId: 'media-photo',
        x: 0.1,
        y: 0.1,
        w: 0.6,
        ar: 0.75,
        z: 0,
      },
    ]);
    expect(mocks.saveVersion.mock.calls[0]?.[3]).toBeUndefined();
  });
});
