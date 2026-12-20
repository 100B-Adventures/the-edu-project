'use client';

import { useCallback, useState } from 'react';

import Link from 'next/link';

import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Lock } from 'lucide-react';

import { slice3Repository } from '../api/slice3.repository';
import { useSlice3Resource } from '../hooks/use-slice3-resource';
import {
  firstPreviewChapter,
  groupToc,
  isPracticeChapter,
  isPreviewChapter,
} from '../model/chapter-nav';
import type { Ebook, EbookTocEntry } from '../model/types';
import { SanitizedChapterBody } from './chapter-body';
import { EbookPurchaseBox } from './ebook-purchase-box';
import { LibraryEntrance, LibraryInvite } from './library-entrance';

/** 시안 library.html `.rd`: 장 이름 + 큰 제목 + 본문 + 이전·다음. 본문은 서버 장 API 값 그대로. */
const ChapterReader = ({
  ebookId,
  chapterNo,
  chapterCount,
  onMove,
  showInvite,
  previewOpen,
  previewTabs,
  toc,
}: {
  toc?: EbookTocEntry[];
  ebookId: number;
  chapterNo: number;
  chapterCount: number;
  onMove: (next: number) => void;
  /** 비회원 미리보기면 그 장이 열려 있는지 판정하는 함수. 없으면(로그인) 전부 열린다. */
  previewOpen?: (no: number) => boolean;
  /** 비회원 미리보기에서 열린 장 둘 이상이면 위에 탭으로 보인다(시안 .pvtab). */
  previewTabs?: { no: number; title: string }[];
  /** 친구와 같이 쓰기 칸을 이 쪽 아래에 보인다(시안: 실전편 첫 쪽). */
  showInvite?: boolean;
}) => {
  const preview = previewOpen !== undefined;
  const locked = preview && !previewOpen(chapterNo);
  const load = useCallback(
    () =>
      preview
        ? locked
          ? Promise.resolve(null)
          : slice3Repository.previewChapter(ebookId, chapterNo)
        : slice3Repository.chapter(ebookId, chapterNo),
    [ebookId, chapterNo, preview, locked]
  );
  const resource = useSlice3Resource(load);
  return (
    <article
      data-testid="library-reader"
      className="max-w-odok-reader min-w-0"
    >
      {previewTabs && previewTabs.length > 1 && (
        <div
          role="tablist"
          aria-label="미리보기 장"
          data-testid="library-preview-tabs"
          className="gap-inline-gap mb-block-gap flex flex-wrap"
        >
          {previewTabs.map((tab) => (
            <Button
              key={tab.no}
              role="tab"
              size="chip"
              aria-selected={tab.no === chapterNo}
              variant="outlined"
              className={tab.no === chapterNo ? 'border-text-main bg-text-main hover:bg-text-main text-white' : undefined}
              onClick={() => onMove(tab.no)}
            >
              {previewTabLabel(tab.title)}
            </Button>
          ))}
        </div>
      )}
      <div className="font-body2-heading text-orange-9">{chapterNo}장</div>
      {locked ? (
        <div className="gap-block-gap flex flex-col items-start">
          <p
            data-testid="library-locked"
            className="text-text-main font-headline2-heading"
          >
            전자책을 사면 열려요
          </p>
          <EbookPurchaseBox />
        </div>
      ) : resource.loading ? (
        <p className="text-gray-9 font-bold">본문을 불러오는 중이에요</p>
      ) : resource.error || !resource.data ? (
        <div className="gap-block-gap flex flex-col items-start">
          <p className="text-text-main font-bold">이 장을 열 수 없어요</p>
          <Button
            variant="secondary"
            onClick={resource.reload}
          >
            다시 불러오기
          </Button>
        </div>
      ) : (
        <>
          <h1 className="text-odok-reader-title max-shell:text-odok-reader-title-mobile text-text-main my-content-gap font-black tracking-tight">
            {resource.data.title}
          </h1>
          <SanitizedChapterBody bodyHtml={resource.data.bodyHtml} />
        </>
      )}
      {resource.data &&
        isPracticeChapter(chapterNo, resource.data.sectionKind, toc) && (
          <Button
            asChild
            size="cta"
            className="mt-section-gap"
          >
            <Link
              data-testid="library-declare-link"
              href="/declarations/new"
            >
              이 장 읽고 자기선언 쓰기
            </Link>
          </Button>
        )}
      {showInvite && <LibraryInvite />}
      {preview && !locked && <EbookPurchaseBox />}
      <nav
        aria-label="장 이동"
        className="border-line-line1 pt-card-pad mt-section-gap flex justify-between border-t"
      >
        {chapterNo > 1 ? (
          <Button
            variant="outlined"
            onClick={() => onMove(chapterNo - 1)}
          >
            {chapterNo - 1}장 이전
          </Button>
        ) : (
          <span />
        )}
        {chapterNo < chapterCount && (
          <Button onClick={() => onMove(chapterNo + 1)}>
            {chapterNo + 1}장 다음
          </Button>
        )}
      </nav>
    </article>
  );
};

/** 시안 library.html 2열: 왼쪽 표지·목차 레일(≥1024 고정, 미만은 표지만) | 오른쪽 읽기 칸. */
/** 시안 library.html 비회원 미리보기 탭 이름: 7장 = 개념노트 쓰는 법, 8장 = 풀이노트 쓰는 법. 다른 장은 목차 제목 그대로. */
const previewTabLabel = (title: string): string =>
  title.includes('개념노트 작성 가이드')
    ? '개념노트 쓰는 법'
    : title.includes('풀이노트 작성 가이드')
      ? '풀이노트 쓰는 법'
      : title;

export const LibraryReader = ({
  books,
  preview = false,
}: {
  books: Ebook[];
  /** 비회원 미리보기: 책마다 정해진 장까지만 열리고 나머지는 자물쇠. */
  preview?: boolean;
}) => {
  const [bookIndex, setBookIndex] = useState(0);
  const [chapterNo, setChapterNo] = useState(() =>
    preview && books[0] ? firstPreviewChapter(books[0]) : 1
  );
  const book = books[bookIndex] ?? books[0];
  if (!book) return null;
  const chapters = Array.from({ length: book.chapterCount }, (_, i) => i + 1);
  return (
    <div className="shell:grid-cols-[var(--spacing-odok-library-rail)_minmax(0,1fr)] gap-odok-library-gap max-shell:gap-section-gap pt-odok-library-pad-top pb-odok-library-pad-bottom px-odok-page-x max-shell:px-section-gap max-w-odok-wide-page mx-auto grid w-full grid-cols-1 items-start">
      <aside
        data-testid="library-toc"
        className="border-line-line1 rounded-odok-done-card p-card-pad shell:sticky shell:top-odok-library-toc-top min-w-0 border bg-white"
      >
        <div className="gap-block-gap flex items-center">
          <OdokImage
            src={ODOK_ASSETS.illust.ebookHero}
            alt={`${book.title} 표지`}
            data-testid="library-book-cover"
            className="w-odok-library-cover rounded-control-compact aspect-[3/4] object-cover"
          />
          <b className="font-body2-heading text-text-main min-w-0">
            {book.title}
          </b>
        </div>
        {!preview && <LibraryEntrance />}
        {books.length > 1 && (
          <div className="gap-content-gap mt-block-gap flex flex-wrap">
            {books.map((b, i) => (
              <Button
                key={b.ebookId}
                size="chip"
                variant="outlined"
                className={i === bookIndex ? 'border-text-main bg-text-main hover:bg-text-main text-white' : undefined}
                onClick={() => {
                  setBookIndex(i);
                  setChapterNo(preview ? firstPreviewChapter(b) : 1);
                }}
              >
                {b.title}
              </Button>
            ))}
          </div>
        )}
        <div className="max-shell:hidden mt-block-gap flex flex-col">
          {(book.toc?.length
            ? groupToc(book.toc)
            : [{ part: null, entries: chapters.map((no) => ({ chapterNo: no, title: `${no}장` })) as EbookTocEntry[] }]
          ).map((group, gi) => (
            <div
              key={`${group.part ?? 'g'}-${gi}`}
              className="flex flex-col"
            >
              {group.part && (
                <div
                  data-testid="library-toc-part"
                  className="font-caption-heading text-gray-9 p-content-gap"
                >
                  {group.part}
                </div>
              )}
              {group.entries.map((entry) => {
                const no = entry.chapterNo;
                const locked = preview && !isPreviewChapter(no, book);
                return (
                  <Button
                    key={no}
                    variant="ghost"
                    size="none"
                    aria-current={no === chapterNo ? 'true' : undefined}
                    onClick={() => setChapterNo(no)}
                    className={cn(
                      'min-h-touch-min rounded-row p-content-gap font-body2-heading w-full justify-start text-left',
                      no === chapterNo
                        ? 'bg-orange-1 text-orange-10'
                        : locked
                          ? 'text-gray-9'
                          : 'text-text-main'
                    )}
                  >
                    <span className="min-w-0 flex-1 whitespace-normal">
                      {entry.title}
                    </span>
                    {locked ? (
                      <Lock
                        aria-label="전자책을 사면 열려요"
                        className="text-gray-9 ml-auto size-4 shrink-0"
                      />
                    ) : preview ? (
                      <small className="text-orange-9 font-caption-heading ml-auto shrink-0">
                        미리보기
                      </small>
                    ) : entry.startPage ? (
                      <small className="text-gray-9 font-caption-normal ml-auto shrink-0">
                        {entry.startPage}쪽
                      </small>
                    ) : null}
                  </Button>
                );
              })}
            </div>
          ))}
        </div>
      </aside>
      <ChapterReader
        ebookId={book.ebookId}
        chapterNo={chapterNo}
        chapterCount={book.chapterCount}
        onMove={setChapterNo}
        previewOpen={
          preview ? (no: number) => isPreviewChapter(no, book) : undefined
        }
        previewTabs={
          preview
            ? chapters
                .filter((no) => isPreviewChapter(no, book))
                .map((no) => ({
                  no,
                  title:
                    book.toc?.find((entry) => entry.chapterNo === no)?.title ??
                    `${no}장`,
                }))
            : undefined
        }
        toc={book.toc}
        showInvite={
          !preview &&
          (book.title.includes('실전편') ||
            (books.length === 1 && chapterNo === 1))
        }
      />
    </div>
  );
};
