'use client';

import { useEffect, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import {
  type ReviewCard as ReviewCardData,
  type ReviewCardsQuery,
  type ReviewOverview,
} from '@/entities/wrong-answer';
import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import { useMyPointWalletQuery } from '@/features/point/hooks/use-point';
import { Skeleton } from '@/shared/components/loading';
import { Button, EmptyState } from '@/shared/components/ui';
import { EdgeCard } from '@/shared/components/ui/edge-card';
import { PageTitle } from '@/shared/components/ui/page-title';
import { PUBLIC } from '@/shared/constants';
import { cn } from '@/shared/lib';

import { useReviewCardsInfiniteQuery } from '../hooks/use-review';
import { SITUATION_BUTTONS } from '../review-labels';
import { QuestKindTag, isNewProblem, questCountText } from './quest-kind';
import { ReviewCard } from './review-card';

export type Filter =
  | { kind: 'all' }
  | { kind: 'bucket'; intervalDays: number }
  | { kind: 'reason'; key: string }
  | { kind: 'unit'; nodeId: number };

export const SECTION_BUTTON_BASE =
  'min-h-touch-min rounded-card border px-4 font-body2-heading';

const expRatio = (me: ReviewOverview['me']) => {
  const total = me.exp + me.expToNext;
  return total > 0 ? Math.round((me.exp / total) * 100) : 0;
};

/** 시안 review.html:299-300: 무료는 '내가 푼 문제만', 1:1 은 '김쌤 숙제 포함' 이 제목 옆 부제 끝에 붙는다. */
const trackNote = (track: string | undefined, reviewDay: number) => {
  if (track === 'FREE') return '내가 푼 문제만';
  if (track === 'ONE') return '김쌤 숙제 포함';
  return `회독 ${reviewDay}일째`;
};

export const LevelBar = ({ overview }: { overview: ReviewOverview }) => {
  const wallet = useMyPointWalletQuery();
  const track = useShellTrackQuery(true).data?.track;
  const ratio = expRatio(overview.me);
  return (
    <section
      aria-label="레벨"
      className="flex flex-wrap items-center gap-x-5 gap-y-3 lg:flex-nowrap"
    >
      <PageTitle
        className="shrink-0"
        sub={`잊을 때쯤 다시 · ${trackNote(track, overview.reviewDay)}`}
      >
        N회독
      </PageTitle>
      <div className="order-last w-full min-w-0 lg:order-none lg:w-auto lg:flex-1">
        <div className="font-body2-heading text-text-main flex justify-between">
          <span>
            Lv.{overview.me.level} · {overview.me.exp} EXP
          </span>
          <span className="text-text-sub1 font-body2-normal">
            Lv.{overview.me.level + 1}까지 {overview.me.expToNext} EXP
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="레벨 진행"
          aria-valuenow={ratio}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2 flex h-3 gap-1"
        >
          <span className="bg-gray-2 h-full flex-1 overflow-hidden rounded-full">
            <i
              className="bg-orange-9 block h-full"
              style={{ width: `${ratio}%` }}
            />
          </span>
        </div>
      </div>
      <span className="border-orange-9 text-orange-10 font-headline2-heading rounded-card min-h-control-sm ml-auto flex items-center border px-4">
        {(wallet.data?.balance ?? 0).toLocaleString('ko-KR')} P
      </span>
    </section>
  );
};

/** 오늘 퀘스트 카드의 문제 사진. 서버가 항목별 `thumbUrl` 을 준다(D-131). */
export const QuestThumb = ({
  url,
  onError,
}: {
  url: string | null | undefined;
  onError?: () => void;
}) => (
  <span
    className="border-line-line1 tablet:aspect-auto tablet:h-28 rounded-card bg-gray-1 relative block aspect-3/4 w-full overflow-hidden border"
    data-testid="quest-thumb"
  >
    {url && (
      <Image
        src={url}
        alt=""
        fill
        unoptimized
        className="object-contain"
        onError={onError}
      />
    )}
  </span>
);

// 문제 카드 줄: 시안 review.html:98·114 .row3 — 390 에서도 세 칸을 한 줄에 둔다(썸네일 카드 3개).
export const QuestSection = ({
  quest,
  onOpen,
}: {
  quest: NonNullable<ReviewOverview['quest']>;
  onOpen: (item: NonNullable<ReviewOverview['quest']>['items'][number]) => void;
}) => {
  // 문제 그림을 못 받은 칸(시안 _edge.js E-REV-1): 깨진 그림 대신 '다시'가 있는 카드로 바꾼다.
  const [failed, setFailed] = useState<number[]>([]);
  const others = quest.items.length - failed.length;
  return (
    <section
      aria-label="오늘 퀘스트"
      className="border-orange-9 rounded-section p-card-pad border-2 bg-white"
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <h2 className="font-headline2-heading text-text-main whitespace-nowrap">
          오늘 퀘스트
        </h2>
        <small className="font-caption-normal text-gray-9 max-tablet:order-last max-tablet:basis-full">
          {questCountText(quest.items)}누르면 문제부터 봐요
        </small>
        <span className="font-body1-heading text-orange-10 ml-auto whitespace-nowrap">
          +{quest.expReward} EXP
        </span>
      </div>
      {quest.items.length === 0 ? (
        <p className="font-body2-normal text-text-sub1">
          퀘스트는 첫 문제를 풀면 열려요.
        </p>
      ) : (
        <ul className="gap-inline-gap tablet:gap-content-gap grid grid-cols-3">
          {quest.items.map((item) => {
            const done = item.solvedStatus === 'SOLVED';
            if (failed.includes(item.position)) {
              return (
                <li
                  key={item.position}
                  className="min-w-0"
                >
                  <EdgeCard
                    testId="quest-thumb-error"
                    // 390 세 칸(시안 review.html): 가운데 세로로 쌓고 설명 칸의 최소 폭을 없애 옆이 잘리지 않게 한다
                    className="max-shell:flex-col max-shell:gap-2 max-shell:px-1.5 max-shell:text-center max-shell:break-keep max-shell:[&>span]:min-w-0"
                    dashed
                    title="문제 이미지를 불러오지 못했어요"
                    sub={
                      others > 0
                        ? `나머지 ${['', '한 ', '두 ', '세 ', '네 '][others] ?? others}문제는 풀 수 있어요`
                        : '다시 눌러 받아 주세요'
                    }
                    onRetry={() =>
                      setFailed((list) =>
                        list.filter((position) => position !== item.position)
                      )
                    }
                  />
                </li>
              );
            }
            return (
              <li
                key={item.position}
                className="flex min-w-0"
              >
                <Button
                  variant="unstyled"
                  disabled={
                    (item.wrongAnswerId === null &&
                      item.challengeId === null) ||
                    done
                  }
                  onClick={() => onOpen(item)}
                  data-testid="review-quest-item"
                  className="border-line-line1 rounded-card hover:border-orange-9 tablet:p-card-pad hover:shadow-popover tablet:gap-2 flex h-full w-full flex-col items-start justify-start gap-1.5 border bg-white p-2 text-left transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-none"
                >
                  <QuestThumb
                    url={item.thumbUrl}
                    onError={() =>
                      setFailed((list) => [...list, item.position])
                    }
                  />
                  <QuestKindTag fresh={isNewProblem(item)} />
                  <span className="font-body1-heading max-tablet:font-caption-heading text-text-main line-clamp-2 w-full">
                    {item.title ?? item.unitTitle ?? '문제'}
                  </span>
                  <span className="font-body2-normal max-tablet:font-caption-normal text-text-sub1 line-clamp-2">
                    {item.stuckReasonLabel ?? item.reason}
                  </span>
                  {item.dueLabel && (
                    <span className="font-body2-normal text-text-sub1 tablet:inline hidden">
                      {item.dueLabel}
                    </span>
                  )}
                  {item.expReward ? (
                    <span
                      className="font-label-heading text-orange-10 bg-orange-1 rounded-pill tablet:px-3 px-2 py-0.5 whitespace-nowrap"
                      data-testid="quest-item-exp"
                    >
                      +{item.expReward} EXP
                    </span>
                  ) : null}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

/** 곡선 위 각 간격의 점. 그 칸에 말풍선이 오면 점선 대신 실선과 점을 찍는다. */
const CURVE_POINTS = [
  { day: 1, x: 160, y: 62 },
  { day: 3, x: 310, y: 96 },
  { day: 7, x: 570, y: 124 },
  { day: 14, x: 940, y: 132 },
];

/** 말풍선 자리. 양 끝 칸은 좁은 폭에서 잘리지 않게 가장자리에 맞춘다. */
const BUBBLE_POS: Record<number, string> = {
  1: '-top-28 left-[2%] shell:left-[16%] shell:-translate-x-1/2',
  3: '-top-20 left-[31%] -translate-x-1/2',
  7: '-top-20 left-[57%] -translate-x-1/2',
  14: '-top-20 right-[6%]',
};

/** 시안 review.html .cx 단추 자리. 14일은 오른쪽 끝에 맞춘다(translateX(-100%)). */
const BUCKET_POS: Record<number, string> = {
  1: 'left-[16%] -translate-x-1/2',
  // 390 에서 건수가 두 자리면 1일 칩과 겹쳐, 좁은 폭은 눈금 오른쪽으로 더 민다
  3: 'left-[31%] -translate-x-1/2 max-shell:-translate-x-1/4',
  7: 'left-[57%] -translate-x-1/2',
  14: 'left-[94%] -translate-x-full',
};

export const CurvePanel = ({
  curve,
  filter,
  onPick,
}: {
  curve: NonNullable<ReviewOverview['curve']>;
  filter: Filter;
  onPick: (intervalDays: number) => void;
}) => {
  // 말풍선은 하나다(시안 .cx b). 여러 칸이 때가 됐으면 가장 많이 밀린 칸 위에 두고, 같으면 긴 간격을 고른다.
  const peak = curve.buckets.reduce<number | null>(
    (best, bucket) =>
      (bucket.dueCount ?? 0) > 0 &&
      (bucket.dueCount ?? 0) >=
        (curve.buckets.find((b) => b.intervalDays === best)?.dueCount ?? 0)
        ? bucket.intervalDays
        : best,
    null
  );
  // 서버가 칸별 수를 주기 전(배포 순서)에는 시안 자리(7일) 점만 남긴다.
  const marked = peak ?? 7;
  return (
    <section
      aria-label="망각곡선"
      className="border-line-line1 rounded-section p-card-pad border"
    >
      <div className="flex items-baseline">
        <h2 className="font-headline2-heading text-text-main">망각곡선</h2>
        <span className="font-body2-heading text-text-sub1 ml-auto">
          오늘 다시 풀 문제{' '}
          <b className="text-orange-10 font-headline2-heading">
            {curve.dueNow}
          </b>
        </span>
      </div>
      <svg
        viewBox="0 0 1000 150"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="mt-2 h-28 w-full"
      >
        <path
          d="M20 14 C120 70 220 100 400 118 S800 130 980 132"
          fill="none"
          className="stroke-orange-9"
          strokeWidth="3"
        />
        <path
          d="M20 14 C120 70 220 100 400 118 S800 130 980 132 L980 140 L20 140z"
          className="fill-orange-9/10"
        />
        <line
          x1="20"
          y1="140"
          x2="980"
          y2="140"
          className="stroke-gray-4"
        />
        <g
          className="stroke-orange-9"
          strokeWidth="3"
        >
          {CURVE_POINTS.map((point) =>
            point.day !== marked && point.day === 14 ? null : (
              <line
                key={point.day}
                x1={point.x}
                y1={point.y}
                x2={point.x}
                y2="140"
                strokeDasharray={point.day === marked ? undefined : '4 4'}
              />
            )
          )}
        </g>
        {CURVE_POINTS.filter((point) => point.day === marked).map((point) => (
          <circle
            key={point.day}
            cx={point.x}
            cy={point.y}
            r="9"
            className="fill-orange-9"
          />
        ))}
      </svg>
      {/* 시안 review.html .cx: 날짜 단추를 곡선 안 그 날짜 자리(left 16·31·57·94%)에 놓는다 */}
      <div
        data-testid="review-curve-axis"
        className="relative mt-1 h-9"
      >
        {peak !== null && (
          <b
            data-testid="review-due-bubble"
            className={cn(
              'bg-gray-12 font-caption-heading rounded-pill absolute px-3 py-1 whitespace-nowrap text-white',
              BUBBLE_POS[peak] ?? 'left-[50%]'
            )}
          >
            이제 풀 때 · {curve.dueNow}문제
          </b>
        )}
        <span className="font-caption-heading text-gray-9 absolute top-1 left-[2%] -translate-x-1/2">
          푼 날
        </span>
        {curve.buckets.map((bucket) => {
          const on =
            filter.kind === 'bucket' &&
            filter.intervalDays === bucket.intervalDays;
          const due = (bucket.dueCount ?? 0) > 0;
          const pos = BUCKET_POS[bucket.intervalDays] ?? 'left-[50%]';
          return (
            <Button
              key={bucket.intervalDays}
              variant="unstyled"
              onClick={() => onPick(bucket.intervalDays)}
              aria-pressed={on}
              data-testid="review-bucket"
              data-due={due || undefined}
              className={cn(
                'font-caption-heading max-shell:px-1.5 absolute top-0 inline-flex min-h-8 items-center rounded-full border px-2.5 whitespace-nowrap transition-colors duration-150 active:scale-[.98]',
                pos,
                // 주황 채움 = 지금 때가 된 칸, 검은 테 = 고른 칸.
                due
                  ? 'border-orange-9 bg-orange-9 text-white'
                  : 'border-line-line1 text-text-main hover:bg-gray-1 bg-white',
                on && 'ring-gray-12 ring-2 ring-offset-1'
              )}
            >
              {bucket.intervalDays}일 · {bucket.count}
            </Button>
          );
        })}
      </div>
    </section>
  );
};

export const SituationPanel = ({
  situation,
  filter,
  onPick,
  onAll,
}: {
  situation: NonNullable<ReviewOverview['situation']>;
  filter: Filter;
  onPick: (key: string) => void;
  onAll: () => void;
}) => (
  <section
    aria-label="상황별"
    className="grid grid-cols-2 gap-3 lg:grid-cols-5"
  >
    <Button
      variant="unstyled"
      aria-pressed={filter.kind === 'all'}
      onClick={onAll}
      className={cn(
        SECTION_BUTTON_BASE,
        filter.kind === 'all'
          ? 'border-orange-9 bg-orange-1 text-orange-10 border-2'
          : 'border-line-line1 bg-white'
      )}
    >
      전체 <b className="text-orange-10">{situation.total}</b>
    </Button>
    {SITUATION_BUTTONS.map((item) => {
      const on = filter.kind === 'reason' && filter.key === item.key;
      return (
        <Button
          key={item.key}
          variant="unstyled"
          aria-pressed={on}
          onClick={() => onPick(item.key)}
          data-testid="review-situation"
          className={cn(
            SECTION_BUTTON_BASE,
            on
              ? 'border-orange-9 bg-orange-1 text-orange-10 border-2'
              : 'border-line-line1 bg-white'
          )}
        >
          {item.label}{' '}
          <b className="text-orange-10">{situation.byReason[item.key] ?? 0}</b>
        </Button>
      );
    })}
  </section>
);

/** 복습 횟수(1~5회) 칸 색. 시안 .u0~.u4 는 연한 주황에서 진한 주황으로 간다. */
const REVIEW_STEP_CLASS = [
  'bg-orange-3 text-text-main',
  'bg-orange-5 text-text-main',
  'bg-orange-7 text-gray-white',
  'bg-orange-9 text-gray-white',
  'bg-orange-10 text-gray-white',
] as const;

/** 단원별(시안 review.html drawUnit): 단원 이름 · 복습 횟수별 쌓은 막대 · 문제 수. */
export const UnitPanel = ({
  units,
  filter,
  onPick,
}: {
  units: NonNullable<ReviewOverview['unit']>;
  filter: Filter;
  onPick: (nodeId: number) => void;
}) => (
  <section
    aria-label="단원별"
    className="gap-inline-gap flex flex-col"
  >
    <div className="flex items-center justify-between">
      <h2 className="font-headline2-heading text-text-main">단원별</h2>
      <span
        aria-hidden
        className="font-caption-heading text-text-sub1 flex items-center gap-2"
      >
        {REVIEW_STEP_CLASS.map((step, index) => (
          <span
            key={step}
            className="flex items-center gap-1"
          >
            <i className={cn('inline-block size-2.5 rounded-sm', step)} />
            {index + 1}회
          </span>
        ))}
      </span>
    </div>
    {units.map((unit) => {
      const nodeId = unit.treeNodeId;
      const on = filter.kind === 'unit' && filter.nodeId === nodeId;
      return (
        <Button
          key={unit.treeNodeId ?? unit.name}
          variant="unstyled"
          disabled={nodeId === null}
          aria-pressed={on}
          onClick={() => nodeId !== null && onPick(nodeId)}
          data-testid="review-unit"
          className={cn(
            'min-h-touch-min rounded-card gap-content-gap px-content-gap grid w-full grid-cols-[minmax(0,1fr)_auto] items-center py-2 text-left',
            'shell:grid-cols-[12.5rem_minmax(0,1fr)_4.5rem]',
            on ? 'bg-orange-1' : 'bg-white'
          )}
        >
          <b className="font-body1-heading text-text-main truncate">
            {unit.name}
          </b>
          <span
            data-testid="review-unit-bar"
            className="max-shell:order-3 max-shell:col-span-2 flex h-5 min-w-0 overflow-hidden rounded-full"
          >
            {unit.byReviewCount.map((value, index) =>
              value > 0 ? (
                <i
                  key={index}
                  style={{ flex: value }}
                  className={cn(
                    'font-caption-heading flex items-center justify-center not-italic',
                    REVIEW_STEP_CLASS[Math.min(index, 4)]
                  )}
                >
                  {value}
                </i>
              ) : null
            )}
          </span>
          <small className="font-body2-normal text-text-sub1 text-right">
            {unit.count}문제
            {unit.dueNow > 0 && ` · 지금 ${unit.dueNow}`}
          </small>
        </Button>
      );
    })}
  </section>
);

export const CardGrid = ({
  title,
  count,
  query,
  onOpen,
  extra,
  showAll = false,
}: {
  title: string;
  count?: number;
  query: ReviewCardsQuery;
  onOpen: (card: ReviewCardData) => void;
  extra?: React.ReactNode;
  /** 전체 보기: 20장 쪽을 끝까지 이어 받아 모든 문제를 펼친다(A116). */
  showAll?: boolean;
}) => {
  const cardsQuery = useReviewCardsInfiniteQuery(query);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = cardsQuery;
  useEffect(() => {
    if (showAll && hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [showAll, hasNextPage, isFetchingNextPage, fetchNextPage]);
  const items = cardsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const totalCount = cardsQuery.data?.pages[0]?.totalCount ?? 0;
  // 상황·간격으로 좁히지 않은 목록(전체, 때가 된 것)이 비면 '문제가 아예 없을 때' 문구를 쓴다.
  const noneAtAll =
    query.view === 'due' ||
    (query.view === 'curve' && query.bucket === undefined);
  return (
    <section>
      <div className="mb-3 flex items-baseline gap-2">
        <h2 className="font-headline2-heading text-text-main">{title}</h2>
        <span className="text-orange-10 font-headline2-heading">
          {count ?? totalCount}
        </span>
        {extra}
      </div>
      {cardsQuery.isPending ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton.Block className="h-60 w-full" />
          <Skeleton.Block className="h-60 w-full" />
          <Skeleton.Block className="h-60 w-full" />
        </div>
      ) : cardsQuery.isError ? (
        <EmptyState
          title="문제를 불러오지 못했어요"
          action={
            <Button
              variant="outlined"
              onClick={() => void cardsQuery.refetch()}
            >
              다시 시도
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          // 시안 review.html:256 필터에 맞는 문제가 없을 때 / :280 문제가 아예 없을 때(#st=empty).
          title={
            noneAtAll
              ? '아직 다시 풀 문제가 없어요'
              : '이 상황의 문제는 오늘 없어요'
          }
          description={
            noneAtAll
              ? '유형 연습에서 풀다 멈추거나 오래 걸린 문제가 여기로 와요'
              : undefined
          }
          action={
            <Button
              asChild
              variant="outlined"
            >
              <Link
                href={PUBLIC.OPEN_CHALLENGE.LIST}
                data-testid="review-empty-practice"
              >
                유형 연습 하러 가기
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {items.map((card) => (
            <ReviewCard
              key={card.wrongAnswerId}
              card={card}
              onOpen={onOpen}
            />
          ))}
        </div>
      )}
      {hasNextPage && !showAll && (
        <div className="mt-3 flex justify-center">
          <Button
            variant="outlined"
            data-testid="review-more"
            isLoading={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
          >
            문제 더 보기
          </Button>
        </div>
      )}
    </section>
  );
};
