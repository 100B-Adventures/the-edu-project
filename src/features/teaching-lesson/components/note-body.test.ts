import { describe, expect, it } from 'vitest';

import { extractPhotoUrls, noteBodyOf } from './teacher-lesson-parts';

const doc = (src: string) =>
  JSON.stringify({
    type: 'doc',
    content: [{ type: 'image', attrs: { src } }, { type: 'paragraph' }],
  });

describe('수업노트 본문 사진(UF-43.5 판서 N)', () => {
  it('T-LB-1 원본 content 의 media:// 사진은 못 열어 0장이다', () => {
    expect(extractPhotoUrls(doc('media://abc'))).toEqual([]);
  });

  it('T-LB-2 resolvedContent 가 있으면 그것으로 사진을 센다', () => {
    const body = noteBodyOf({
      content: doc('media://abc'),
      resolvedContent: { content: doc('https://cdn.example/a.jpg') },
    });
    expect(extractPhotoUrls(body)).toEqual(['https://cdn.example/a.jpg']);
  });

  it('T-LB-3 resolvedContent 가 비면 원본 content 로 되돌아간다', () => {
    expect(noteBodyOf({ content: 'x', resolvedContent: { content: '' } })).toBe(
      'x'
    );
    expect(noteBodyOf(undefined)).toBeUndefined();
  });
});
