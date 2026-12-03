'use client';

import { useState } from 'react';

import Link from 'next/link';

import {
  useAppPolicyQuery,
  useGrowthPeriodsQuery,
} from '@/features/app-shell/hooks/use-shell-queries';
import { monthDayLabel } from '@/features/app-shell/model/format';
import { useWeeklyRetrospectQuery } from '@/features/dashboard/hooks/use-retrospect-query';
import { ScreenState } from '@/shared/components/screen-state';
import { PRIVATE } from '@/shared/constants';

import { type PeriodId, PeriodTabs } from './period-tabs';
import { RetroSection } from './retro-section';
import { StatGrid } from './stat-grid';
import { WeekGroups } from './week-groups';
import { WeeklyPagesChart } from './weekly-pages-chart';

const isFirstDay = (block: {
  pagesWritten: number;
  revisions: number;
  reviews: number;
  exp: number;
}) => block.pagesWritten + block.revisions + block.reviews + block.exp === 0;

const CHART_TITLE: Record<PeriodId, string> = {
  week: '주마다 쓴 쪽',
  month: '달마다 쓴 쪽',
  total: '지금까지 쓴 쪽',
};

/**
 * 내 성과(시안 v3.25.2 perf.html). 제목+기간 탭 → 핵심 숫자 → 쓴 쪽 막대 → 회고 목록.
 * 폭·여백은 시안 `.pw`(:8, 1024 미만 :49). 등수·비교·질책 문구가 없다(AC-47d·47k).
 */
export const PerformancePage = () => {
  const [period, setPeriod] = useState<PeriodId>('week');
  const periodsQuery = useGrowthPeriodsQuery();
  const policyQuery = useAppPolicyQuery();
  const retroQuery = useWeeklyRetrospectQuery();
  const block = periodsQuery.data?.[period];
  const program = periodsQuery.data?.program;
  const retro = retroQuery.data;
  const retroTitle = retro
    ? `이번 주 회고 · ${monthDayLabel(retro.weekOf)} ~ ${monthDayLabel(retro.weekEnd)}`
    : '이번 주 회고';

  return (
    <div
      className="shell:px-10 shell:pt-8 shell:pb-16 gap-block-gap mx-auto flex w-full max-w-295 flex-col px-4 pt-4 pb-10"
      data-testid="performance-page"
    >
      <div className="gap-content-gap flex flex-wrap items-center">
        <h1 className="font-headline1-heading text-text-main">내 성과</h1>
        <PeriodTabs
          value={period}
          onChange={setPeriod}
        />
      </div>
      {program && (
        <p
          data-testid="perf-subtitle"
          className="font-body1-normal text-gray-10"
        >
          오독공 {program.totalDays}일 · {program.dayNo}일째 ·{' '}
          {monthDayLabel(program.startedOn)
            .replace('월 ', '/')
            .replace('일', '')}{' '}
          시작
        </p>
      )}
      <ScreenState
        status={
          periodsQuery.isError
            ? 'error'
            : periodsQuery.isPending
              ? 'loading'
              : 'ready'
        }
        error={{ onRetry: () => periodsQuery.refetch() }}
      >
        {block && (
          <>
            {isFirstDay(block) && (
              <p className="font-body2-normal text-gray-9">
                첫 노트를 올리면 여기에 쌓이기 시작해요.
              </p>
            )}
            <StatGrid
              block={block}
              period={period}
              level={periodsQuery.data?.level}
              expSub={
                policyQuery.data
                  ? `풀이 고치기 +${policyQuery.data.scoreTable.solutionReviseExp} EXP`
                  : undefined
              }
            />
            <section className="gap-content-gap flex flex-col">
              <h2 className="font-headline2-heading text-text-main">
                {CHART_TITLE[period]}
              </h2>
              <WeeklyPagesChart
                weeks={periodsQuery.data?.weeklyKinds ?? []}
                period={period}
                total={{
                  pages: block.pagesWritten,
                  blankSolves: block.blankSolves,
                  reviews: block.reviews,
                }}
              />
            </section>
          </>
        )}
      </ScreenState>
      <RetroSection
        title={retroTitle}
        rows={(retro?.retrospects ?? []).map((item) => ({
          id: item.id,
          reflectDate: item.reflectDate,
          mood: item.mood,
          text: item.content,
          aiSummary: item.aiSummary,
        }))}
        summary={retro?.aiSummary ?? null}
      />
      <WeekGroups weeks={periodsQuery.data?.weeklyKinds ?? []} />
      <Link
        href={PRIVATE.LEARNING.KEYWORD_MAP}
        className="font-body2-heading text-orange-11 min-h-touch-min inline-flex items-center"
      >
        개념 지도 보기
      </Link>
    </div>
  );
};
