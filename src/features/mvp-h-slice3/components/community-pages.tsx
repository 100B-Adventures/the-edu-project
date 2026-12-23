'use client';

import { useCallback, useState } from 'react';

import Link from 'next/link';

import {
  type ColumnListItem,
  repository as columnRepository,
} from '@/entities/column';
import SocialLoginButton from '@/features/auth/components/social-login-button';
import { CommunityCommentContainer } from '@/features/community-comment';
import { PublicRedactedNoteImage } from '@/features/public-note-redaction/components/public-redacted-note-image';
import { useSession } from '@/providers/session/session-context';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { DropdownMenu } from '@/shared/components/ui/dropdown-menu';
import { EmptyState } from '@/shared/components/ui/empty-state';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { PRIVATE } from '@/shared/constants';
import {
  AlertTriangle,
  FileText,
  Heart,
  MoreHorizontal,
  Search,
  Share2,
} from 'lucide-react';

import { slice3Repository } from '../api/slice3.repository';
import { useSlice3Resource } from '../hooks/use-slice3-resource';
import { formatFeedDate } from '../model/best-week';
import type { FeedItem } from '../model/types';
import { ArticleCard } from './community/article-card';
import { BestWeekBand } from './community/best-week-band';
import {
  CommunityNav,
  CommunityPills,
  type CommunityTab,
} from './community/community-nav';
import {
  type FeedFilter,
  FeedFilterChips,
} from './community/feed-filter-chips';
import { LoginPromptDialog } from './community/login-prompt-dialog';
import { NotePhotoCard } from './community/note-photo-card';
import { useNotePhoto } from './community/note-photo-guard';
import { OtherNotes } from './community/other-notes';
import { SubjectUnitChips } from './community/subject-unit-chips';
import { VideoList } from './community/video-list';
import { Slice3Page, Slice3Status } from './slice3-layout';

const noteEmptyTitle = (filter: FeedFilter) =>
  filter === 'CONCEPT'
    ? '아직 공개된 개념노트가 없어요'
    : filter === 'SOLUTION'
      ? '아직 공개된 풀이노트가 없어요'
      : '아직 올라온 노트가 없어요';

export const PublicFeedPage = () => {
  const { status } = useSession();
  const [filter, setFilter] = useState<FeedFilter>('ALL');
  const [mode, setMode] = useState<CommunityTab>('NOTE');
  const load = useCallback(async () => {
    if (mode === 'VIDEO') return { mode, items: [] };
    if (mode === 'ARTICLE') {
      const page = await columnRepository.getColumnList({
        page: 0,
        size: 10,
        sort: 'LATEST',
      });
      return { mode, items: page.content };
    }
    // 노트 칩 셋(전체·개념·풀이)은 한 번 받아 칩에서 거른다. 우수 띠는 거르지 않은 목록에서 뽑는다.
    return { mode, items: await slice3Repository.feed('NOTE', 'ALL') };
  }, [mode]);
  const resource = useSlice3Resource(load);
  const data = resource.data?.mode === mode ? resource.data : null;
  const allNotes = data?.mode === 'NOTE' ? (data.items as FeedItem[]) : [];
  const notes = allNotes.filter(
    (item) => filter === 'ALL' || item.noteKind === filter
  );
  const articles =
    data?.mode === 'ARTICLE' ? (data.items as ColumnListItem[]) : [];

  const publishLink = (
    <Button asChild>
      <Link href={PRIVATE.DASHBOARD.UNIT_NOTES}>내 노트 올리기</Link>
    </Button>
  );
  const statusBox =
    mode === 'VIDEO' ? null : resource.loading || !data ? (
      resource.error ? (
        <EmptyState
          icon={
            <AlertTriangle
              aria-hidden
              className="size-8"
            />
          }
          title={
            mode === 'ARTICLE'
              ? '글을 불러오지 못했어요'
              : '공개 글을 불러오지 못했어요'
          }
          description="잠시 뒤 다시 시도해 주세요."
          action={
            <Button onClick={() => void resource.reload()}>
              다시 불러오기
            </Button>
          }
        />
      ) : (
        <Slice3Status
          title={
            mode === 'ARTICLE'
              ? '글을 불러오는 중이에요'
              : '공개 글을 불러오는 중이에요'
          }
          description="잠시만 기다려 주세요."
        />
      )
    ) : mode === 'ARTICLE' && !articles.length ? (
      <EmptyState
        icon={
          <FileText
            aria-hidden
            className="size-8"
          />
        }
        title="아직 공개된 글이 없어요"
        description="승인된 글이 게시되면 이 탭에서 읽을 수 있어요."
      />
    ) : mode === 'NOTE' && !notes.length ? (
      <EmptyState
        icon={
          <FileText
            aria-hidden
            className="size-8"
          />
        }
        title={noteEmptyTitle(filter)}
        description="내 노트를 첫 번째로 올려 볼까요? 공개로 바꾸면 다른 학생이 볼 수 있어요."
        action={publishLink}
      />
    ) : null;

  return (
    <main
      className="py-section-gap gap-block-gap mx-auto flex w-full max-w-280 flex-col px-4 md:px-6"
      data-testid="mvp-h-slice3-page"
    >
      <CommunityPills />
      <header className="gap-content-gap flex items-center justify-between">
        <h1 className="font-headline1-heading text-text-main text-heading-wrap">
          커뮤니티
        </h1>
        {status === 'authenticated' && (
          <Button
            asChild
            variant="outlined"
          >
            <Link href={PRIVATE.DASHBOARD.UNIT_NOTES}>올리기</Link>
          </Button>
        )}
      </header>
      <CommunityNav
        value={mode}
        onChange={setMode}
      />
      {mode === 'NOTE' && !resource.loading && (
        <BestWeekBand items={allNotes} />
      )}
      {mode === 'NOTE' && (
        <FeedFilterChips
          value={filter}
          onChange={setFilter}
        />
      )}
      {mode === 'NOTE' && <SubjectUnitChips />}
      {mode === 'NOTE' ? (
        <div
          className="gap-block-gap feed-m:grid-cols-3 feed-l:grid-cols-4 grid grid-cols-2"
          data-testid="feed-photo-grid"
        >
          {statusBox ? (
            <div className="col-span-full">{statusBox}</div>
          ) : (
            notes.map((item) => (
              <NotePhotoCard
                key={item.id}
                item={item}
              />
            ))
          )}
        </div>
      ) : mode === 'VIDEO' ? (
        <VideoList />
      ) : (
        (statusBox ?? (
          <div className="gap-grid-gap tablet:grid-cols-2 grid">
            {articles.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
              />
            ))}
          </div>
        ))
      )}
    </main>
  );
};

export { BestNotesPage } from './community-best-notes-page';
export { DeclarationPage } from './community-declaration-page';
export { PublishNotePage } from './community-publish-note-page';

export const PublicNotePage = ({ id }: { id: number }) => {
  const { status } = useSession();
  const [loginAction, setLoginAction] = useState<'응원' | '신고' | null>(null);
  const load = useCallback(() => slice3Repository.feedItem(id), [id]);
  const resource = useSlice3Resource(load);
  const notePhoto = useNotePhoto(resource.data?.redactedImageUrl);
  const [cheered, setCheered] = useState(false);
  const [reported, setReported] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const copyLink = async () => {
    // 클립보드 API 는 보안 연결(https·localhost)에서만 있다. 없거나 막히면 임시 입력칸으로 복사해 보고,
    // 그것도 안 되면 "복사하지 못했어요" 를 보여 준다. 누르고 아무 반응이 없는 상태를 만들지 않는다(PUB-W1-5).
    const href = window.location.href;
    let ok = false;
    try {
      await navigator.clipboard.writeText(href);
      ok = true;
    } catch {
      try {
        const area = document.createElement('textarea');
        area.value = href;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand('copy');
        document.body.removeChild(area);
      } catch {
        ok = false;
      }
    }
    setCopied(ok);
    setCopyFailed(!ok);
  };
  const cheer = async () => {
    // 비회원은 서버를 부르지 않고 숫자도 올리지 않는다. 로그인 시트만 띄운다(AC-71j).
    if (status !== 'authenticated') {
      setLoginAction('응원');
      return;
    }
    try {
      await slice3Repository.cheer(id);
      setCheered(true);
    } catch {
      setCheered(false);
    }
  };
  const report = async () => {
    if (status !== 'authenticated') {
      setLoginAction('신고');
      return;
    }
    try {
      await slice3Repository.reportContent('NOTE', id, 'INAPPROPRIATE');
      setReported(true);
    } catch {
      setReported(false);
    }
  };
  return (
    <Slice3Page
      width="wide"
      hero={
        <>
          <CommunityPills />
          <CommunityNav />
        </>
      }
    >
      <Link
        href="/community"
        className="font-caption-normal text-gray-9 hover:text-text-main min-h-touch-min inline-flex items-center self-start"
      >
        커뮤니티 › 노트
      </Link>
      {resource.loading ? (
        <Slice3Status
          title="노트를 불러오는 중이에요"
          description="잠시만 기다려 주세요."
        />
      ) : resource.error || !resource.data ? (
        <EmptyState
          icon={
            <Search
              aria-hidden
              className="size-8"
            />
          }
          title="볼 수 없는 노트예요"
          description="주소를 다시 확인하거나 커뮤니티에서 다른 노트를 찾아보세요."
          action={
            <Button asChild>
              <Link href="/community">커뮤니티로</Link>
            </Button>
          }
        />
      ) : (
        <section
          className="gap-block-gap flex flex-col"
          data-testid="public-note-detail"
        >
          <header className="gap-content-gap flex flex-col">
            <h1 className="font-headline1-heading text-text-main text-heading-wrap">
              {resource.data.title}
            </h1>
            <div className="gap-inline-gap flex flex-wrap items-center">
              <StatusBadge
                variant="primary"
                label="익명 공개"
              />
              <StatusBadge
                variant="default"
                label="개인정보 가림"
              />
              {resource.data.best && (
                <StatusBadge
                  variant="success"
                  label="이번 주 베스트"
                />
              )}
            </div>
            <p
              className="gap-inline-gap font-caption-normal text-gray-9 flex items-center"
              data-testid="public-note-author"
            >
              <span
                aria-hidden="true"
                className="bg-orange-3 text-orange-11 font-caption-heading rounded-pill grid size-7 place-items-center"
              >
                {(resource.data.authorAlias?.trim() || '익명').slice(0, 1)}
              </span>
              <b className="font-body2-heading text-text-main">
                {resource.data.authorAlias?.trim() || '익명'}
              </b>
              {formatFeedDate(resource.data.publishedAt)}
            </p>
          </header>
          <div className="gap-grid-gap grid items-start lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <Card.Content className="gap-content-gap flex flex-col">
                {notePhoto.photo ? (
                  <PublicRedactedNoteImage
                    redactedImageUrl={notePhoto.photo}
                    onLoad={notePhoto.onLoad}
                    alt={`${resource.data.title} 가림 사본`}
                  />
                ) : (
                  <div
                    className="bg-gray-1 rounded-card font-body2-heading text-gray-9 gap-content-gap flex aspect-4/3 flex-col items-center justify-center"
                    data-testid="public-note-no-photo"
                  >
                    <FileText
                      aria-hidden
                      className="size-8"
                    />
                    사진 없는 노트
                  </div>
                )}
                <p className="font-body1-normal text-text-main whitespace-pre-wrap">
                  {resource.data.preview}
                </p>
              </Card.Content>
              <Card.Footer className="gap-inline-gap justify-start">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={cheer}
                  disabled={cheered}
                  aria-label={cheered ? '응원을 보냈어요' : '응원 보내기'}
                  aria-pressed={cheered}
                  className="gap-inline-gap text-gray-10 aria-pressed:text-orange-11"
                >
                  <Heart
                    aria-hidden
                    className="size-5"
                    fill={cheered ? 'currentColor' : 'none'}
                  />
                  응원 {resource.data.cheers + (cheered ? 1 : 0)}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void copyLink()}
                  aria-label={
                    copied
                      ? '링크를 복사했어요'
                      : copyFailed
                        ? '링크를 복사하지 못했어요'
                        : '링크 복사'
                  }
                  className="gap-inline-gap text-gray-10"
                >
                  <Share2
                    aria-hidden
                    className="size-5"
                  />
                  {copied
                    ? '복사했어요'
                    : copyFailed
                      ? '복사하지 못했어요'
                      : '공유'}
                </Button>
                <DropdownMenu>
                  <DropdownMenu.Trigger
                    aria-label="더보기"
                    className="text-gray-9 ml-auto flex min-h-11 min-w-11 items-center justify-center rounded-md"
                  >
                    <MoreHorizontal
                      size={18}
                      aria-hidden
                    />
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Content className="flex min-w-36 flex-col items-stretch">
                    <DropdownMenu.Item
                      disabled={reported}
                      onSelect={() => void report()}
                    >
                      {reported ? '신고를 접수했어요' : '신고하기'}
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu>
              </Card.Footer>
            </Card>
            <div className="gap-block-gap flex flex-col">
              <CommunityCommentContainer publicNoteId={id} />
              {status === 'unauthenticated' && (
                <Card data-testid="public-note-join">
                  <Card.Content className="gap-content-gap flex flex-col">
                    <p className="font-body2-heading text-text-main">
                      댓글과 응원은 가입하면 바로 남길 수 있어요
                    </p>
                    <SocialLoginButton variant="text" />
                  </Card.Content>
                </Card>
              )}
            </div>
          </div>
          <OtherNotes currentId={id} />
        </section>
      )}
      <LoginPromptDialog
        open={loginAction !== null}
        action={loginAction ?? '응원'}
        onClose={() => setLoginAction(null)}
        redirectTo={`/community/notes/${id}`}
      />
    </Slice3Page>
  );
};
