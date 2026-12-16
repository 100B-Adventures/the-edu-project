import { describe, expect, it } from 'vitest';

import { firstPreviewChapter, groupToc, isPracticeChapter, isPreviewChapter, nextChapterNo } from './chapter-nav';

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

describe('전자책 실전편 구분과 목차 묶음(AC-78a)', () => {
  it('T-ELM-78a 장 응답의 구분이 목차보다 먼저고, 실전편이면 true', () => {
    expect(isPracticeChapter(9, 'PRACTICE', null)).toBe(true);
    expect(isPracticeChapter(9, 'THEORY', [{ chapterNo: 9, sectionKind: 'PRACTICE' }])).toBe(false);
    expect(isPracticeChapter(9, undefined, [{ chapterNo: 9, sectionKind: 'PRACTICE' }])).toBe(true);
  });
  it('T-ELM-78a 거절: 구분 정보가 어디에도 없으면 실전편으로 추측하지 않는다', () => {
    expect(isPracticeChapter(12, undefined, null)).toBe(false);
    expect(isPracticeChapter(12, undefined, [{ chapterNo: 1, sectionKind: 'PRACTICE' }])).toBe(false);
  });
  it('T-ELM-LB4 연속한 같은 묶음 제목끼리 묶는다', () => {
    const g = groupToc([
      { partTitle: 'PART 1' }, { partTitle: 'PART 1' }, { partTitle: '실전편' }, { partTitle: null },
    ]);
    expect(g.map((x) => [x.part, x.entries.length])).toEqual([['PART 1', 2], ['실전편', 1], [null, 1]]);
  });
});

describe('전자책 비회원 미리보기 장(A044)', () => {
  it('T-ELM-A044 목차의 미리보기 표시가 있으면 그것을, 없으면 앞에서 N장까지를 따른다', () => {
    const withToc = { previewChapterCount: 2, chapterCount: 9, toc: [1, 7, 8].map((chapterNo) => ({ chapterNo, preview: chapterNo !== 1 })) };
    expect(isPreviewChapter(7, withToc)).toBe(true);
    expect(isPreviewChapter(1, withToc)).toBe(false);
    expect(firstPreviewChapter(withToc)).toBe(7);
    expect(isPreviewChapter(2, { previewChapterCount: 2, chapterCount: 9 })).toBe(true);
    expect(isPreviewChapter(3, { previewChapterCount: 2, chapterCount: 9 })).toBe(false);
  });
  it('T-ELM-A044 거절: 열린 장이 하나도 없으면 1장을 돌려준다', () => {
    expect(firstPreviewChapter({ previewChapterCount: 0, chapterCount: 3 })).toBe(1);
  });
});
