'use client';

import { useCallback, useState } from 'react';

import Link from 'next/link';

import {
  type ColumnListItem,
  repository as columnRepository,
} from '@/entities/column';
import { CommunityCommentContainer } from '@/features/community-comment';
import { PublicRedactedNoteImage } from '@/features/public-note-redaction/components/public-redacted-note-image';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { EmptyState } from '@/shared/components/ui/empty-state';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import { AlertTriangle, FileText, Search } from 'lucide-react';

import { slice3Repository } from '../api/slice3.repository';
import { useSlice3Resource } from '../hooks/use-slice3-resource';
import type { CommunityTab, FeedItem, NoteKindFilter } from '../model/types';
import { CommunityFeedNavigation } from './community-contract-ui';
import { Slice3Page, Slice3Status } from './slice3-layout';

export const PublicFeedPage = ({
  initialKind = 'NOTE',
}: {
  initialKind?: FeedItem['kind'];
}) => {
  const [tab, setTab] = useState<CommunityTab>(initialKind);
  const [noteKind, setNoteKind] = useState<NoteKindFilter>('ALL');
  const load = useCallback(async () => {
    if (tab === 'VIDEO') {
      return { mode: 'VIDEO' as const, items: [] };
    }
    if (tab === 'ARTICLE') {
      const page = await columnRepository.getColumnList({
        page: 0,
        size: 10,
        sort: 'LATEST',
      });
      return { mode: 'ARTICLE' as const, items: page.content };
    }
    const items = await slice3Repository.feed(
      tab,
      tab === 'NOTE' ? noteKind : undefined
    );
    return { mode: 'FEED' as const, items };
  }, [noteKind, tab]);
  const resource = useSlice3Resource(load);
  const feedItems = resource.data?.mode === 'FEED' ? resource.data.items : null;
  const articles =
    resource.data?.mode === 'ARTICLE' ? resource.data.items : null;

  const noteLabel = (item: FeedItem) => {
    if (item.noteKind === 'CONCEPT') return '개념노트';
    if (item.noteKind === 'SOLUTION') return '풀이노트';
    return '공개 노트';
  };

  const articleCard = (article: ColumnListItem) => (
    <Card key={article.id}>
      <Card.Header>
        <div className="gap-content-gap flex flex-col">
          <div className="gap-inline-gap flex flex-wrap">
            <StatusBadge
              variant="default"
              label="글"
            />
            {article.tags.slice(0, 2).map((tag) => (
              <StatusBadge
                key={tag}
                variant="default"
                label={`#${tag}`}
              />
            ))}
          </div>
          <Card.Title>{article.title}</Card.Title>
          <Card.Description>
            {article.authorName ?? article.authorNickname ?? '오독공'} · 조회{' '}
            {article.viewCount}
          </Card.Description>
        </div>
      </Card.Header>
      <Card.Footer>
        <Button
          asChild
          variant="secondary"
        >
          <Link href={PUBLIC.COMMUNITY.COLUMN.DETAIL(article.id)}>글 읽기</Link>
        </Button>
      </Card.Footer>
    </Card>
  );

  return (
    <Slice3Page
      eyebrow="커뮤니티"
      title="커뮤니티"
      description="공개에 동의한 익명 노트와 자기선언을 모아 봐요."
    >
      <CommunityFeedNavigation
        tab={tab}
        noteKind={noteKind}
        onTabChange={setTab}
        onNoteKindChange={setNoteKind}
      />
      {(tab === 'NOTE' || tab === 'DECLARATION') && (
        <div className="gap-content-gap flex flex-wrap">
          <Button
            asChild
            variant={tab === 'DECLARATION' ? 'primary' : 'outlined'}
          >
            <Link
              href={
                tab === 'DECLARATION'
                  ? '/declarations/new'
                  : PRIVATE.DASHBOARD.UNIT_NOTES
              }
            >
              {tab === 'DECLARATION' ? '내 선언 쓰기' : '내 노트 올리기'}
            </Link>
          </Button>
        </div>
      )}
      {tab === 'VIDEO' ? (
        <EmptyState
          icon={
            <FileText
              aria-hidden
              className="size-8"
            />
          }
          title="영상 원천을 연결하는 중이에요"
          description="영상 원천과 학생 직접 게시 범위가 결정되면 실제 목록을 연결합니다."
        />
      ) : resource.loading ? (
        <Slice3Status
          title={
            tab === 'ARTICLE'
              ? '글을 불러오는 중이에요'
              : '공개 글을 불러오는 중이에요'
          }
          description="잠시만 기다려 주세요."
        />
      ) : resource.error ? (
        <EmptyState
          icon={
            <AlertTriangle
              aria-hidden
              className="size-8"
            />
          }
          title={
            tab === 'ARTICLE'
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
      ) : articles?.length ? (
        <div className="gap-grid-gap grid md:grid-cols-2">
          {articles.map(articleCard)}
        </div>
      ) : feedItems?.length ? (
        <div className="gap-grid-gap grid md:grid-cols-2">
          {feedItems.map((item) => (
            <Card key={`${item.kind}-${item.id}`}>
              <Card.Header>
                <div className="gap-content-gap flex flex-col">
                  <div className="gap-inline-gap flex flex-wrap">
                    <StatusBadge
                      variant="default"
                      label={
                        item.kind === 'NOTE' ? noteLabel(item) : '자기선언'
                      }
                    />
                    {item.best && (
                      <StatusBadge
                        variant="primary"
                        label="이번 주 베스트"
                      />
                    )}
                  </div>
                  <Card.Title>{item.title}</Card.Title>
                  <Card.Description>{item.preview}</Card.Description>
                </div>
              </Card.Header>
              <Card.Footer>
                {item.kind === 'NOTE' && (
                  <Button
                    asChild
                    variant="secondary"
                  >
                    <Link href={`/community/notes/${item.id}`}>노트 보기</Link>
                  </Button>
                )}
                <span className="font-caption-normal text-gray-9">
                  응원 {item.cheers}
                </span>
              </Card.Footer>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={
            <FileText
              aria-hidden
              className="size-8"
            />
          }
          title={
            tab === 'ARTICLE'
              ? '아직 공개된 글이 없어요'
              : tab === 'DECLARATION'
                ? '아직 올라온 다짐이 없어요'
                : noteKind === 'CONCEPT'
                  ? '아직 공개된 개념노트가 없어요'
                  : noteKind === 'SOLUTION'
                    ? '아직 공개된 풀이노트가 없어요'
                    : '아직 공개된 노트가 없어요'
          }
          description={
            tab === 'ARTICLE'
              ? '승인된 글이 게시되면 이 탭에서 읽을 수 있어요.'
              : tab === 'DECLARATION'
                ? '첫 자기선언을 익명으로 나누면 다른 학생이 다시 시작할 수 있어요.'
                : '내 노트를 첫 번째로 올려 볼까요? 공개로 바꾸면 다른 학생이 볼 수 있어요.'
          }
          action={
            tab === 'ARTICLE' ? undefined : (
              <Button asChild>
                <Link
                  href={
                    tab === 'DECLARATION'
                      ? '/declarations/new'
                      : PRIVATE.DASHBOARD.UNIT_NOTES
                  }
                >
                  {tab === 'DECLARATION' ? '내 선언 쓰기' : '내 노트 올리기'}
                </Link>
              </Button>
            )
          }
        />
      )}
    </Slice3Page>
  );
};

export { BestNotesPage } from './community-best-notes-page';
export { DeclarationPage } from './community-declaration-page';
export { PublishNotePage } from './community-publish-note-page';

export const PublicNotePage = ({ id }: { id: number }) => {
  const load = useCallback(() => slice3Repository.feedItem(id), [id]);
  const resource = useSlice3Resource(load);
  const [cheered, setCheered] = useState(false);
  const [reported, setReported] = useState(false);
  const cheer = async () => {
    try {
      await slice3Repository.cheer(id);
      setCheered(true);
    } catch {
      setCheered(false);
    }
  };
  const report = async () => {
    try {
      await slice3Repository.reportContent('NOTE', id, 'INAPPROPRIATE');
      setReported(true);
    } catch {
      setReported(false);
    }
  };
  return (
    <Slice3Page
      eyebrow="공개 노트"
      title="공개 노트"
      description="작성자가 공개에 동의한 익명 가림 사본이에요."
    >
      <Button
        asChild
        variant="ghost"
        className="self-start"
      >
        <Link href="/community">커뮤니티로 돌아가기</Link>
      </Button>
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
        <div className="gap-grid-gap grid items-start lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <Card.Header>
              <div className="gap-content-gap flex flex-col">
                <div className="gap-inline-gap flex flex-wrap">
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
                <Card.Title>{resource.data.title}</Card.Title>
                <Card.Description>
                  공개 전 이름·학교·연락처를 가린 노트예요.
                </Card.Description>
              </div>
            </Card.Header>
            <Card.Content className="gap-content-gap flex flex-col">
              {resource.data.redactedImageUrl && (
                <PublicRedactedNoteImage
                  redactedImageUrl={resource.data.redactedImageUrl}
                  alt={`${resource.data.title} 가림 사본`}
                />
              )}
              <p className="font-body1-normal text-text-main whitespace-pre-wrap">
                {resource.data.preview}
              </p>
            </Card.Content>
            <Card.Footer>
              <Button
                onClick={cheer}
                disabled={cheered}
              >
                {cheered ? '응원을 보냈어요' : '응원 보내기'}
              </Button>
              <Button
                variant="ghost"
                onClick={report}
                disabled={reported}
              >
                {reported ? '신고를 접수했어요' : '신고하기'}
              </Button>
            </Card.Footer>
          </Card>
          <CommunityCommentContainer publicNoteId={id} />
        </div>
      )}
    </Slice3Page>
  );
};
