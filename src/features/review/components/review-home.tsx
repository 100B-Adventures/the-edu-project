'use client';

import { useState } from 'react';

import { useRouter } from 'next/navigation';

import {
  type ReviewCardsQuery,
  type ReviewView,
} from '@/entities/wrong-answer';
import { Skeleton } from '@/shared/components/loading';
import { Button, EmptyState, showBottomToast } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { getApiError } from '@/shared/lib';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';
import { BookOpenText, ChartLine, LayoutGrid, Shuffle } from 'lucide-react';

import {
  useRandomProblemMutation,
  useReviewOverviewQuery,
} from '../hooks/use-review';
import { type PreviewCard, questItemToCard } from '../quest-preview';
import { ReviewImportMenu } from './review-import-menu';
import {
  CardGrid,
  CurvePanel,
  type Filter,
  LevelBar,
  QuestSection,
  SituationPanel,
  UnitPanel,
} from './review-panels';
import { ReviewPreviewDialog } from './review-preview-dialog';
import { ReviewProgramRequired } from './review-program-required';

const VIEW_TABS: Array<{
  view: ReviewView;
  label: string;
  icon: typeof ChartLine;
}> = [
  { view: 'curve', label: '망각곡선', icon: ChartLine },
  { view: 'situation', label: '상황별', icon: LayoutGrid },
  { view: 'unit', label: '단원별', icon: BookOpenText },
];

const VIEW_LABEL = Object.fromEntries(
  VIEW_TABS.map((tab) => [tab.view, tab.label])
) as Record<ReviewView, string>;

const toCardsQuery = (
  view: ReviewView,
  filter: Filter,
  showAll: boolean
): ReviewCardsQuery => {
  if (view === 'curve' && filter.kind === 'bucket') {
    return { view: 'curve', bucket: filter.intervalDays };
  }
  if (view === 'situation' && filter.kind === 'reason') {
    return { view: 'situation', reason: filter.key };
  }
  if (view === 'unit' && filter.kind === 'unit') {
    return { view: 'unit', nodeId: filter.nodeId };
  }
  // 망각곡선 첫 목록 '이제 풀 때' 는 머리의 '오늘 다시 풀 문제' 와 같은 기준(지금 때가 된 것)이다.
  if (view === 'curve' && !showAll) return { view: 'due' };
  return { view: 'curve' };
};

/**
 * 수치표 R-01: 본문 아래 안쪽 120px(390 은 150px)을 비워 고정 막대가 본문을 덮지 않게 한다.
 * 셸이 꺼져 있으면 기존 폭·여백 그대로다.
 */
const BODY_CLASS = {
  shell:
    'max-w-odok-body gap-4 px-4 pt-4 pb-37.5 shell:gap-6 shell:px-7 shell:pt-6 shell:pb-30 odok-wide:px-10 odok-wide:pt-7',
  legacy: 'max-w-page-max gap-section-gap p-card-pad pb-32',
} as const;

/** 고정 막대: 셸이면 사이드바(208) 오른쪽부터, 1024 미만은 하단 탭 위. */
const DOCK_CLASS = {
  shell:
    'bottom-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom))] shell:bottom-0 shell:left-odok-sidebar-width left-0 right-0',
  legacy:
    'bottom-control-xl left-0 right-0 lg:bottom-0 lg:left-(--spacing-sidebar-width)',
} as const;

export const ReviewHome = () => {
  const shellOn = isMvpHShellEnabled();
  const bodyClass = shellOn ? BODY_CLASS.shell : BODY_CLASS.legacy;
  const router = useRouter();
  const [view, setView] = useState<ReviewView>('curve');
  const [filter, setFilter] = useState<Filter>({ kind: 'all' });
  const [showAll, setShowAll] = useState(false);
  const [preview, setPreview] = useState<PreviewCard | null>(null);
  const overviewQuery = useReviewOverviewQuery(view);
  const randomMutation = useRandomProblemMutation();

  const openBlank = (wrongAnswerId: number) =>
    router.push(PRIVATE.DASHBOARD.STUDENT_REVIEW_BLANK(wrongAnswerId));

  const switchView = (next: ReviewView) => {
    setView(next);
    setFilter({ kind: 'all' });
    setShowAll(false);
  };

  const handleRandom = async () => {
    try {
      const picked = await randomMutation.mutateAsync();
      openBlank(picked.wrongAnswerId);
    } catch (error) {
      if (getApiError(error)?.code === 'NO_REVIEWABLE_PROBLEM') {
        showBottomToast('오늘 다시 풀 문제가 없어요.');
        return;
      }
      showBottomToast('무작위 문제를 고르지 못했어요.');
    }
  };

  if (overviewQuery.isPending) {
    return (
      <div className="max-w-page-max p-card-pad mx-auto flex w-full flex-col gap-4">
        <Skeleton.Block className="h-16 w-full" />
        <Skeleton.Block className="h-48 w-full" />
        <Skeleton.Block className="h-40 w-full" />
      </div>
    );
  }
  if (overviewQuery.isError || !overviewQuery.data) {
    return (
      <div className="max-w-page-max p-card-pad mx-auto w-full">
        <EmptyState
          title="N회독을 불러오지 못했어요"
          action={
            <Button
              variant="outlined"
              onClick={() => void overviewQuery.refetch()}
            >
              다시 시도
            </Button>
          }
        />
      </div>
    );
  }

  const overview = overviewQuery.data;
  const cardsQuery = toCardsQuery(view, filter, showAll);
  const cardsTitle =
    filter.kind === 'bucket'
      ? `${filter.intervalDays}일 지난 문제`
      : cardsQuery.view === 'due'
        ? '이제 풀 때'
        : `${VIEW_LABEL[view]} · 전체`;

  return (
    <div className={cn(bodyClass, 'mx-auto flex w-full flex-col')}>
      <LevelBar overview={overview} />
      {overview.quest && (
        <QuestSection
          quest={overview.quest}
          onOpen={(item) => setPreview(questItemToCard(item))}
        />
      )}
      <ReviewProgramRequired />
      {/* 시안 review.html .vw: 1024 미만은 탭 셋이 한 줄을 채우고 '문제 올리기' 는 둘째 줄로 내려간다 */}
      <div
        role="tablist"
        aria-label="보기 전환"
        className="flex flex-wrap items-center gap-2"
      >
        {VIEW_TABS.map((tab) => {
          const Icon = tab.icon;
          const on = view === tab.view;
          return (
            <Button
              key={tab.view}
              variant="unstyled"
              role="tab"
              aria-selected={on}
              onClick={() => switchView(tab.view)}
              data-testid={`review-tab-${tab.view}`}
              className={cn(
                'min-h-touch-min rounded-button font-body2-heading max-tablet:gap-1 max-tablet:px-2 max-shell:flex-1 max-shell:justify-center inline-flex items-center gap-2 border px-4 whitespace-nowrap transition-colors duration-150 active:scale-[.98]',
                on
                  ? 'border-gray-12 bg-gray-12 text-white'
                  : 'border-line-line2 hover:bg-gray-1 bg-white'
              )}
            >
              <Icon
                size={18}
                aria-hidden="true"
                className="shrink-0"
              />
              {tab.label}
            </Button>
          );
        })}
        <div className="max-shell:flex max-shell:w-full max-shell:justify-end ml-auto">
          <ReviewImportMenu />
        </div>
      </div>
      {view === 'curve' && overview.curve && (
        <CurvePanel
          curve={overview.curve}
          filter={filter}
          onPick={(intervalDays) => setFilter({ kind: 'bucket', intervalDays })}
        />
      )}
      {view === 'situation' && overview.situation && (
        <SituationPanel
          situation={overview.situation}
          filter={filter}
          onPick={(key) => setFilter({ kind: 'reason', key })}
          onAll={() => setFilter({ kind: 'all' })}
        />
      )}
      {view === 'unit' && overview.unit && (
        <UnitPanel
          units={overview.unit}
          filter={filter}
          onPick={(nodeId) => setFilter({ kind: 'unit', nodeId })}
        />
      )}
      <CardGrid
        title={cardsTitle}
        query={cardsQuery}
        onOpen={setPreview}
        showAll={showAll}
        extra={
          // 시안 review.html:232 '전체 보기'(data-act=all): 좁힌 목록을 전체 목록으로 되돌린다.
          <Button
            variant="unstyled"
            size="none"
            className="text-orange-9 min-h-touch-min ml-auto text-sm font-extrabold"
            data-testid="review-all-view"
            aria-pressed={filter.kind === 'all' && showAll}
            onClick={() => {
              setFilter({ kind: 'all' });
              setShowAll(true);
            }}
          >
            전체 보기
          </Button>
        }
      />
      {view === 'curve' && filter.kind === 'all' && overview.curve && (
        <CardGrid
          title="곧 잊을 문제"
          count={
            overview.curve.soonForget.tomorrow +
            overview.curve.soonForget.dayAfter
          }
          query={{ view: 'soon', within: 2 }}
          onOpen={setPreview}
          extra={
            <span className="ml-auto flex gap-2">
              <span className="border-line-line2 rounded-pill font-caption-heading border px-3 py-1">
                내일 {overview.curve.soonForget.tomorrow}
              </span>
              <span className="border-line-line2 rounded-pill font-caption-heading border px-3 py-1">
                모레 {overview.curve.soonForget.dayAfter}
              </span>
            </span>
          }
        />
      )}
      <div
        className={cn(
          DOCK_CLASS[shellOn ? 'shell' : 'legacy'],
          'border-line-line1 shell:pb-[calc(var(--spacing-card-pad)+env(safe-area-inset-bottom))] fixed z-(--z-layer-chrome) flex items-center justify-end gap-3 border-t bg-white p-3',
          // 시안 review.html: 막대의 글과 단추는 본문 좌우 여백에 맞춘다
          shellOn && 'shell:px-7 odok-wide:px-10 max-shell:px-4'
        )}
      >
        <p
          className="font-caption-heading max-shell:min-w-0 shell:font-body1-heading text-text-main mr-auto"
          data-testid="review-random-hint"
        >
          고르기 어려우면 <b className="text-orange-10">아무 문제나 하나</b>
        </p>
        <Button
          variant="key"
          size="large"
          className="max-shell:h-11 max-shell:px-4 shell:min-w-60 shrink-0 gap-2 whitespace-nowrap"
          isLoading={randomMutation.isPending}
          onClick={() => void handleRandom()}
          data-testid="review-random"
        >
          <Shuffle
            size={20}
            aria-hidden="true"
          />
          무작위 한 문제
        </Button>
      </div>
      <ReviewPreviewDialog
        card={preview}
        onClose={() => setPreview(null)}
      />
    </div>
  );
};
