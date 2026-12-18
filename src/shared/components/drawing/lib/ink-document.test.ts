import { describe, expect, it } from 'vitest';

import {
  legacyPhotoObject,
  parseInkDocument,
  serializeInkDocument,
} from './ink-document';

describe('TC-320-08 판 JSON v2 저장·다시 열기(FDD §5.1)', () => {
  const photos = [
    {
      id: 'p1',
      mediaId: 'm1',
      x: 0.1,
      y: 0.2,
      w: 0.5,
      ar: 0.75,
      src: 'blob:x',
      bytes: 9,
    },
  ];

  it('저장한 사진은 mediaId·자리·크기만 담기고 다시 읽으면 그대로 돌아온다', () => {
    const raw = serializeInkDocument({
      text: '본문',
      strokes: [],
      photos,
      paper: { w: 800.4, h: 1200 },
    });
    const json = JSON.parse(raw);
    expect(json.v).toBe(2);
    expect(json.photos[0]).toEqual({
      id: 'p1',
      mediaId: 'm1',
      x: 0.1,
      y: 0.2,
      w: 0.5,
      ar: 0.75,
      z: 0,
    });
    const back = parseInkDocument(raw);
    expect(back?.photos).toEqual([
      { id: 'p1', mediaId: 'm1', x: 0.1, y: 0.2, w: 0.5, ar: 0.75 },
    ]);
    expect(back?.paper).toEqual({ w: 800, h: 1200 });
    expect(back?.legacyPhoto).toBeNull();
  });

  it('옛 판(paperPhoto 한 장)은 사진 한 장으로 읽히고 mediaId 는 비어 있다', () => {
    const doc = parseInkDocument(
      JSON.stringify({
        text: '',
        strokes: [],
        paperPhoto: 'data:image/jpeg;base64,QUJD',
      })
    );
    expect(doc?.legacyPhoto).toBe('data:image/jpeg;base64,QUJD');
    const object = legacyPhotoObject({
      dataUrl: 'data:image/jpeg;base64,QUJD',
      ar: 0.5,
      strokes: [],
      id: 'legacy',
    });
    expect(object.mediaId).toBeNull();
    expect(object.legacy).toBe(true);
    expect(object.w).toBeGreaterThan(0);
    expect(object.w).toBeLessThanOrEqual(1);
  });

  it('거절: 깨진 JSON 은 null, 값이 깨진 사진 한 줄은 그 사진만 건너뛴다', () => {
    expect(parseInkDocument('{깨짐')).toBeNull();
    expect(parseInkDocument(null)).toBeNull();
    const doc = parseInkDocument(
      JSON.stringify({
        text: '',
        strokes: [],
        photos: [
          { id: 'ok', mediaId: 'm', x: 0, y: 0, w: 0.5, ar: 1 },
          { id: 'bad', mediaId: 'm', x: 0, y: 0, w: 0, ar: 1 },
          { id: 3 },
        ],
      })
    );
    expect(doc?.photos.map((p) => p.id)).toEqual(['ok']);
  });

  it('한 쪽 상한 10장을 넘는 사진은 읽을 때 잘린다', () => {
    const many = Array.from({ length: 14 }, (_, i) => ({
      id: `p${i}`,
      mediaId: `m${i}`,
      x: 0,
      y: 0,
      w: 0.3,
      ar: 1,
    }));
    expect(
      parseInkDocument(JSON.stringify({ text: '', strokes: [], photos: many }))
        ?.photos
    ).toHaveLength(10);
  });
});
