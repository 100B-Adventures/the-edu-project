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

type TocLike = { chapterNo: number; sectionKind?: string }[] | null | undefined;

/** AC-78a: 실전편 장이면 자기선언으로 가는 길을 보인다. 장 응답의 구분이 먼저, 없으면 목차. 둘 다 없으면 보이지 않는다(추측 금지). */
export const isPracticeChapter = (
  chapterNo: number,
  chapterKind: string | null | undefined,
  toc: TocLike
): boolean => {
  if (chapterKind) return chapterKind === 'PRACTICE';
  return toc?.find((entry) => entry.chapterNo === chapterNo)?.sectionKind === 'PRACTICE';
};

export type TocGroup<T> = { part: string | null; entries: T[] };

/** 시안 library `.pt`: 연속한 장을 묶음 제목(PART …)으로 묶는다. 묶음 제목이 없으면 한 묶음. */
export const groupToc = <T extends { partTitle?: string | null }>(
  toc: T[]
): TocGroup<T>[] => {
  const groups: TocGroup<T>[] = [];
  for (const entry of toc) {
    const part = entry.partTitle ?? null;
    const last = groups[groups.length - 1];
    if (last && last.part === part) last.entries.push(entry);
    else groups.push({ part, entries: [entry] });
  }
  return groups;
};

/** 비회원이 읽을 수 있는 장인가. 목차가 있으면 목차의 미리보기 표시, 없으면 앞에서 previewChapterCount 장까지. */
export const isPreviewChapter = (
  chapterNo: number,
  ebook: {
    previewChapterCount: number;
    toc?: { chapterNo: number; preview?: boolean }[];
  }
): boolean => {
  const entry = ebook.toc?.find((item) => item.chapterNo === chapterNo);
  if (entry && entry.preview !== undefined) return entry.preview;
  return chapterNo <= ebook.previewChapterCount;
};

/** 비회원이 처음 여는 장. 열린 장이 없으면 1장. */
export const firstPreviewChapter = (ebook: {
  chapterCount: number;
  previewChapterCount: number;
  toc?: { chapterNo: number; preview?: boolean }[];
}): number => {
  const nos = ebook.toc?.length
    ? ebook.toc.map((item) => item.chapterNo)
    : Array.from({ length: ebook.chapterCount }, (_, i) => i + 1);
  return nos.find((no) => isPreviewChapter(no, ebook)) ?? 1;
};
