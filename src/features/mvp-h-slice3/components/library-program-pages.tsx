'use client';

import { useCallback } from 'react';

import Link from 'next/link';

import { useSession } from '@/providers/session/session-context';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { BookOpen } from 'lucide-react';

import { slice3Repository } from '../api/slice3.repository';
import { useLevelReload } from '../hooks/use-level-reload';
import { pendingLoad, useSessionWait } from '../hooks/use-session-wait';
import { useSlice3Resource } from '../hooks/use-slice3-resource';
import { nextChapterNo } from '../model/chapter-nav';
import type { Ebook, EbookChapter } from '../model/types';
import { SanitizedChapterBody } from './chapter-body';
import { EbookPurchaseBox } from './ebook-purchase-box';
import { LibraryReader } from './library-reader';
import { Slice3Page, Slice3Status } from './slice3-layout';

/** 빈 서재의 버튼. 1:1 학생은 레벨 테스트가 막혀 있어(LevelGuestShell) 전자책으로 보낸다. */
const EmptyShelfAction = () => {
  const { level: state, waiting, reload } = useLevelReload();
  // 이 버튼은 로그인한 학생의 빈 서재에만 그려진다. 선생님은 틀(LevelGuestShell)이 먼저 막는다.
  if (state !== 'level' && state !== 'one' && state !== 'error') return null;
  if (state === 'error')
    return (
      <Button
        onClick={() => void reload()}
        disabled={waiting}
        variant="secondary"
      >
        다시 불러오기
      </Button>
    );
  return (
    <Button
      asChild
      size="cta"
    >
      <Link href={state === 'one' ? '/ebook' : '/level'}>
        {state === 'one' ? '전자책 보기' : '58일 레벨 테스트 받기'}
      </Link>
    </Button>
  );
};

export const EbookLibraryPage = () => {
  const { status } = useSession();
  const purchased = status === 'authenticated';
  const waiting = useSessionWait();
  const load = useCallback(
    () =>
      waiting
        ? pendingLoad<Ebook[]>()
        : purchased
          ? slice3Repository.library()
          : slice3Repository.publicLibrary(),
    [purchased, waiting]
  );
  const resource = useSlice3Resource(load);
  if (
    !purchased &&
    !resource.loading &&
    !resource.error &&
    resource.data?.length
  ) {
    return (
      <LibraryReader
        books={resource.data}
        preview
      />
    );
  }
  if (purchased && !resource.loading && !resource.error) {
    if (resource.data?.length) return <LibraryReader books={resource.data} />;
    return (
      <main className="px-section-gap pt-odok-library-empty-top">
        <section
          data-testid="library-empty"
          className="max-w-odok-library-empty p-odok-library-empty-pad border-line-line1 rounded-odok-done-card mx-auto flex w-full flex-col items-center gap-4.5 border border-dashed text-center"
        >
          {/* 시안 library.html 빈 칸(실측): 아이콘 줄 48 · 18 · 제목 22px · 22 · 단추 */}
          <span className="flex h-12 items-start">
            <BookOpen
              aria-hidden="true"
              className="size-odok-done-next-icon text-gray-9"
            />
          </span>
          <b className="text-odok-section-sm font-odok-heavy text-gray-10 leading-normal">
            서재가 비어 있어요
          </b>
          <span className="mt-1 flex justify-center empty:hidden">
            <EmptyShelfAction />
          </span>
        </section>
      </main>
    );
  }
  return (
    <Slice3Page
      eyebrow="내 서재"
      // 로그인 확인 중에는 회원인지 모르므로 비회원 문구를 먼저 보이지 않는다.
      title={
        waiting ? '전자책' : purchased ? '구매한 전자책' : '전자책 미리보기'
      }
      description={
        waiting
          ? undefined
          : purchased
            ? '구매한 책은 이곳에서 이어 읽을 수 있어요.'
            : '로그인 전에는 책마다 정해진 장까지 미리 볼 수 있어요.'
      }
    >
      {resource.loading ? (
        <Slice3Status
          title="서재를 불러오는 중이에요"
          description="잠시만 기다려 주세요."
        />
      ) : resource.error ? (
        <Card>
          <Card.Title>서재를 불러오지 못했어요</Card.Title>
          <Card.Footer>
            <Button
              onClick={resource.reload}
              variant="secondary"
            >
              다시 불러오기
            </Button>
          </Card.Footer>
        </Card>
      ) : resource.data?.length ? (
        <>
          <div className="gap-grid-gap grid md:grid-cols-2">
            {resource.data.map((book) => (
              <Card key={book.ebookId}>
                <Card.Header>
                  <OdokImage
                    src={ODOK_ASSETS.illust.ebookHero}
                    alt={`${book.title} 표지`}
                    data-testid="library-book-cover"
                    className="rounded-card aspect-[3/4] w-24 shrink-0 object-cover"
                  />
                  <div>
                    <Card.Title>{book.title}</Card.Title>
                    <Card.Description>
                      전체 {book.chapterCount}장 · 미리보기{' '}
                      {book.previewChapterCount}장
                    </Card.Description>
                  </div>
                </Card.Header>
                <Card.Footer>
                  <Button
                    asChild
                    size="cta"
                  >
                    <Link href={`/library/${book.ebookId}/chapters/1`}>
                      {purchased ? '첫 장 읽기' : '첫 장 미리보기'}
                    </Link>
                  </Button>
                </Card.Footer>
              </Card>
            ))}
          </div>
          <Button
            asChild
            variant="outlined"
          >
            <Link href="/declarations/new">실전편 자기선언 쓰기</Link>
          </Button>
        </>
      ) : (
        <div
          data-testid="library-empty"
          className="rounded-card border-line-line1 p-card-pad gap-block-gap mx-auto flex w-full max-w-130 flex-col items-center border border-dashed text-center"
        >
          <b className="font-headline1-heading font-odok-heavy text-text-main">
            {purchased ? '서재가 비어 있어요' : '미리 볼 책을 준비하고 있어요'}
          </b>
        </div>
      )}
      {!purchased && !resource.loading && <EbookPurchaseBox />}
    </Slice3Page>
  );
};

export { ProgramPathPage } from './program/program-page';

export const EbookChapterPage = ({
  ebookId,
  chapterNo,
}: {
  ebookId: number;
  chapterNo: number;
}) => {
  const { status } = useSession();
  const purchased = status === 'authenticated';
  const waiting = useSessionWait();
  const load = useCallback(
    () =>
      waiting
        ? pendingLoad<EbookChapter>()
        : purchased
          ? slice3Repository.chapter(ebookId, chapterNo)
          : slice3Repository.previewChapter(ebookId, chapterNo),
    [ebookId, chapterNo, purchased, waiting]
  );
  const resource = useSlice3Resource(load);
  // 다음 장 계산에 쓰는 회원 서재. 로그인한 사람만 묻는다.
  const loadLibrary = useCallback(
    () => (purchased ? slice3Repository.library() : Promise.resolve([])),
    [purchased]
  );
  const library = useSlice3Resource(loadLibrary);
  const next = nextChapterNo(
    chapterNo,
    library.data?.find((book) => book.ebookId === ebookId),
    purchased
  );
  return (
    <Slice3Page
      eyebrow="내 서재"
      title={resource.data?.title ?? `${chapterNo}장`}
      description={
        waiting
          ? undefined
          : purchased
            ? '구매한 전자책의 본문이에요.'
            : '전자책 미리보기 본문이에요.'
      }
    >
      {resource.loading ? (
        <Slice3Status
          title="본문을 불러오는 중이에요"
          description="잠시만 기다려 주세요."
        />
      ) : resource.error || !resource.data ? (
        <Slice3Status
          title="이 장을 열 수 없어요"
          description="구매한 책인지 서재에서 확인해 주세요."
        />
      ) : (
        <Card>
          <Card.Content>
            <SanitizedChapterBody bodyHtml={resource.data.bodyHtml} />
          </Card.Content>
          <Card.Footer>
            {next !== null && (
              <Button asChild>
                <Link
                  data-testid="ebook-next-chapter"
                  href={`/library/${ebookId}/chapters/${next}`}
                >
                  다음 장 · {next}장
                </Link>
              </Button>
            )}
            <Button
              asChild
              variant="outlined"
            >
              <Link href="/declarations/new">읽고 난 뒤 자기선언 쓰기</Link>
            </Button>
          </Card.Footer>
        </Card>
      )}
      {!purchased && !resource.loading && <EbookPurchaseBox />}
    </Slice3Page>
  );
};

export { ProgramDayWorkspace as ProgramDayPage } from '@/features/mvp-h-program/components/program-day-workspace';
