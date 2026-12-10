'use client';

import { useState } from 'react';


import { messageText } from '@/entities/shell/model/message-text';
import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import {
  useAppPolicyQuery,
  useGrowthPeriodsQuery,
  useReceivedMessagesQuery,
} from '@/features/app-shell/hooks/use-shell-queries';
import { monthDayLabel } from '@/features/app-shell/model/format';
import { useWeeklyRetrospectQuery } from '@/features/dashboard/hooks/use-retrospect-query';
import { ScreenState } from '@/shared/components/screen-state';

import { perfSubtitle } from '../model/perf-subtitle';

import { type PeriodId, PeriodTabs } from './period-tabs';
import { RetroSection } from './retro-section';
import { WeekGroups } from './week-groups';
import { TeacherLettersSection } from './teacher-letters-section';
import { StatGrid } from './stat-grid';
import { WeeklyPagesChart } from './weekly-pages-chart';

const isFirstDay = (block: {
  pagesWritten: number;
  revisions: number;
  reviews: number;
  exp: number;
}) => block.pagesWritten + block.revisions + block.reviews + block.exp === 0;

const CHART_TITLE: Record<PeriodId, string> = {
  week: '주마다 쓴 쪽',
  total: '지금까지 쓴 쪽',
};

const DELTA_LABEL: Record<PeriodId, string> = {
  week: '이번 주',
  total: '지금까지',
};

const mondayOf = (iso: string) => {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  const daysFromMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysFromMonday);
  return date.toISOString().slice(0, 10);
};

const programWeekLabel = (weekStart: string, programStart: string) => {
  const from = Date.parse(`${programStart}T00:00:00Z`);
  const to = Date.parse(`${weekStart}T00:00:00Z`);
  return `${Math.floor((to - from) / (7 * 24 * 60 * 60 * 1000)) + 1}주`;
};

/**
 * 내 성과(시안 v3.25.2 perf.html). 제목+기간 탭 → 핵심 숫자 → 쓴 쪽 막대 → 회고 목록.
 * 폭·여백은 시안 `.pw`(:8, 1024 미만 :49). 등수·비교·질책 문구가 없다(AC-47d·47k).
 */
export const PerformancePage = () => {
  const [period, setPeriod] = useState<PeriodId>('week');
  const periodsQuery = useGrowthPeriodsQuery();
  const policyQuery = useAppPolicyQuery();
  const messagesQuery = useReceivedMessagesQuery();
  const retroQuery = useWeeklyRetrospectQuery();
  const block = periodsQuery.data?.[period];
  const program = periodsQuery.data?.program;
  const trackSubtitle = perfSubtitle(useShellTrackQuery(true).data?.track);
  const retro = retroQuery.data;
  const programWeekStart = program ? mondayOf(program.startedOn) : null;
  const programWeeks = (periodsQuery.data?.weeklyKinds ?? [])
    .filter((week) => !programWeekStart || week.weekStart >= programWeekStart)
    .map((week) => ({
      ...week,
      label: programWeekStart
        ? programWeekLabel(week.weekStart, programWeekStart)
        : undefined,
    }));
  const messages = (messagesQuery.data ?? [])
    .map((message) => ({
      id: message.id,
      at: message.regDate,
      text: messageText(message),
      weekStart: mondayOf(message.regDate),
    }))
    .filter((message) => message.text);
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
      {!program && trackSubtitle && (
        <p
          data-testid="perf-subtitle"
          className="font-body1-normal text-gray-10"
        >
          {trackSubtitle}
        </p>
      )}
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
              total={periodsQuery.data?.total ?? block}
              delta={block}
              period={period}
              level={periodsQuery.data?.level}
              deltaLabel={
                period === 'total' && program
                  ? `${monthDayLabel(program.startedOn).replace('월 ', '/').replace('일', '')}부터`
                  : DELTA_LABEL[period]
              }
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
                weeks={programWeeks}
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
      <TeacherLettersSection />
      <RetroSection
        title={retroTitle}
        rows={(retro?.retrospects ?? []).map((item) => ({
          id: item.id,
          reflectDate: item.reflectDate,
          mood: item.mood,
          text: item.content,
          aiSummary: item.aiSummary,
          teacherLetters: messages.filter(
            (message) => message.at.slice(0, 10) === item.reflectDate
          ),
        }))}
        summary={retro?.aiSummary ?? null}
      />
      {/* 시안 perf.html:102 '주마다 묶어 보기': 주 · 종류별 횟수 · 사진 · 내 한 줄 · 선생님 한마디(값이 없는 칸은 빈 문구). */}
      <WeekGroups
        weeks={programWeeks.map((week) => ({
          ...week,
          reflectionLine:
            retro && mondayOf(retro.weekOf) === week.weekStart
              ? (retro.retrospects[0]?.content ?? null)
              : null,
          teacherLine:
            messages.find((message) => message.weekStart === week.weekStart)
              ?.text ?? null,
        }))}
      />
    </div>
  );
};
