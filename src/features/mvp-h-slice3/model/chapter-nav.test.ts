import { describe, expect, it } from 'vitest';

import { nextChapterNo } from './chapter-nav';

const ebook = { chapterCount: 8, previewChapterCount: 2 };

describe('전자책 다음 장(FDD §20.4.8 LB3)', () => {
  it('T-ELM-LB3 다음 장 번호로 가고 마지막 장이면 null', () => {
    expect(nextChapterNo(3, ebook, true)).toBe(4);
    expect(nextChapterNo(8, ebook, true)).toBeNull();
  });
  it('T-ELM-LB3 거절: 구매 전에는 미리보기 장을 넘어가지 않는다', () => {
    expect(nextChapterNo(2, ebook, false)).toBeNull();
    expect(nextChapterNo(1, ebook, false)).toBe(2);
    expect(nextChapterNo(1, null, true)).toBeNull();
  });
});
