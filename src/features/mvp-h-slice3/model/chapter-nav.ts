/** FDD LB3: 다음 장 번호로 이동, 마지막 장이면 숨긴다. 구매 전에는 미리보기 장 수까지만. */
export const nextChapterNo = (
  chapterNo: number,
  ebook: { chapterCount: number; previewChapterCount: number } | null | undefined,
  purchased: boolean
): number | null => {
  if (!ebook) return null;
  const last = purchased ? ebook.chapterCount : ebook.previewChapterCount;
  return chapterNo < last ? chapterNo + 1 : null;
};
