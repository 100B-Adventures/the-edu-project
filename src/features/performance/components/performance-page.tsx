'use client';

import { useState } from 'react';

import { repository as retrospectRepository } from '@/entities/retrospect';
import { messageText } from '@/entities/shell/model/message-text';
import {
  useAppPolicyQuery,
  useGrowthPeriodsQuery,
  useReceivedMessagesQuery,
} from '@/features/app-shell/hooks/use-shell-queries';
import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import { monthDayLabel } from '@/features/app-shell/model/format';
import { useWeeklyRetrospectQuery } from '@/features/dashboard/hooks/use-retrospect-query';
import { ScreenState } from '@/shared/components/screen-state';
import { showBottomToast } from '@/shared/components/ui';

import { useTeacherLetters } from '../hooks/use-teacher-letters';
import { perfSubtitle } from '../model/perf-subtitle';
import { mondayOf } from '../model/retro-range';
import { type PeriodId, PeriodTabs } from './period-tabs';
import {
  type RetroRow,
  RetroSection,
  useRetroViewState,
} from './retro-section';
import { StatGrid } from './stat-grid';
import { TeacherLettersSection } from './teacher-letters-section';
import { TotalRetros, TotalRetrosFromSignup } from './total-retros';
import { WeekGroups, slashDay } from './week-groups';
import { WeeklyPagesChart } from './weekly-pages-chart';

type CountBlock = {
  pagesWritten: number;
  revisions: number;
  reviews: number;
  exp: number;
};

const isEmptyBlock = (block: CountBlock) =>
  block.pagesWritten + block.revisions + block.reviews + block.exp === 0;

/** 이번 주가 0이어도 지금까지 기록(total)이 있으면 첫날이 아니다(디자인 QA: 기록 251개인데 '쌓이기 시작해요'가 떴다). */
export const isFirstDay = (block: CountBlock, total?: CountBlock | null) =>
  isEmptyBlock(block) && (!total || isEmptyBlock(total));

const CHART_TITLE: Record<PeriodId, string> = {
  week: '주마다 쓴 쪽',
  total: '지금까지 쓴 쪽',
};

const DELTA_LABEL: Record<PeriodId, string> = {
  week: '이번 주',
  total: '지금까지',
};

const todayIso = () => {
  const day = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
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
  const teacherLetters = useTeacherLetters();
  const weekRetroView = useRetroViewState();
  const periodsQuery = useGrowthPeriodsQuery();
  const policyQuery = useAppPolicyQuery();
  const messagesQuery = useReceivedMessagesQuery();
  const retroQuery = useWeeklyRetrospectQuery();
  const block = periodsQuery.data?.[period];
  const program = periodsQuery.data?.program;
  const trackSubtitle = perfSubtitle(useShellTrackQuery(true).data?.track);
  const retro = retroQuery.data;
  // 시안 perf.html:101 '이전 회고 더 보기': 누를 때마다 한 주씩 더 거슬러 올라가 받아 온다(A156).
  const [olderRows, setOlderRows] = useState<RetroRow[]>([]);
  const [olderWeeks, setOlderWeeks] = useState(0);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const loadOlder = async () => {
    if (!retro || loadingOlder) return;
    const base = new Date(`${retro.weekOf}T00:00:00Z`);
    base.setUTCDate(base.getUTCDate() - 7 * (olderWeeks + 1));
    setLoadingOlder(true);
    try {
      const week = await retrospectRepository.getWeekly(
        base.toISOString().slice(0, 10)
      );
      setOlderWeeks((count) => count + 1);
      setOlderRows((rows) => [
        ...rows,
        ...week.retrospects.map((item) => ({
          id: item.id,
          reflectDate: item.reflectDate,
          mood: item.mood,
          text: item.content,
          aiSummary: item.aiSummary,
          teacherLetters: [],
        })),
      ]);
      showBottomToast(
        week.retrospects.length > 0
          ? `${monthDayLabel(week.weekOf)} ~ ${monthDayLabel(week.weekEnd)} 회고 ${week.retrospects.length}개를 더 불러왔어요`
          : `${monthDayLabel(week.weekOf)} ~ ${monthDayLabel(week.weekEnd)}에는 남긴 회고가 없어요`
      );
    } catch {
      showBottomToast('이전 회고를 불러오지 못했어요. 다시 눌러 주세요.');
    } finally {
      setLoadingOlder(false);
    }
  };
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
      source: 'message' as const,
      text: messageText(message),
      teacherName: message.teacherName ?? undefined,
      weekStart: mondayOf(message.regDate),
    }))
    .filter((message) => message.text);
  const retroTitle = retro
    ? `이번 주 회고 · ${slashDay(retro.weekOf)} ~ ${slashDay(retro.weekEnd)}`
    : '이번 주 회고';
  // 편지(/student/letters)는 보낸 날의 회고 카드 안에 넣고, 그 날 회고가 없으면 아래 편지 칸에 남긴다.
  const letters = teacherLetters.letters.map((letter) => ({
    id: letter.id,
    text: letter.body,
    at: letter.createdAt,
    teacherName: letter.teacherName,
    unread: !letter.read,
  }));
  const lettersOn = (date: string) => [
    ...letters.filter((letter) => letter.at.slice(0, 10) === date),
    ...messages.filter((message) => message.at.slice(0, 10) === date),
  ];
  const totalProps = {
    current: {
      weekOf: retro?.weekOf ?? mondayOf(todayIso()),
      items: retro?.retrospects ?? [],
      isPending: retroQuery.isPending || periodsQuery.isPending,
      isError: retroQuery.isError,
      refetch: () => retroQuery.refetch(),
    },
    letters,
    messages,
    onOpenLetter: (id: number) => void teacherLetters.open(id),
  };
  // 서버의 지난 주 값과 같은 규칙: 내용이 있는 가장 늦은 날의 회고.
  const currentLine = [...(retro?.retrospects ?? [])]
    .sort((a, b) => b.reflectDate.localeCompare(a.reflectDate))
    .find((item) => item.content)?.content;
  const retroDates = new Set([
    ...(retro?.retrospects ?? []).map((item) => item.reflectDate),
    ...olderRows.map((row) => row.reflectDate),
  ]);

  return (
    <div
      className="shell:px-10 shell:pt-8 shell:pb-16 shell:gap-10 mx-auto flex w-full max-w-295 flex-col gap-7 px-4 pt-4 pb-10"
      data-testid="performance-page"
      // 시안 perf.html: 바탕은 흰색이다(셸 바탕 베이지를 이 화면에서만 바꾼다)
      data-odok-white=""
    >
      {/* 시안 perf.html: 제목과 부제는 붙어 있고 아래 구획과만 간격이 벌어진다 */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="perf-title text-text-main tracking-tight">내 성과</h1>
          <PeriodTabs
            value={period}
            onChange={setPeriod}
          />
        </div>
        {!program && trackSubtitle && (
          <p
            data-testid="perf-subtitle"
            className="perf-sub text-gray-10"
          >
            {trackSubtitle}
          </p>
        )}
        {program && (
          <p
            data-testid="perf-subtitle"
            className="perf-sub text-gray-10"
          >
            오독공 {program.totalDays}일 · {program.dayNo}일째 ·{' '}
            {monthDayLabel(program.startedOn)
              .replace('월 ', '/')
              .replace('일', '')}{' '}
            시작
          </p>
        )}
      </div>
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
            {isFirstDay(block, periodsQuery.data?.total) && (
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
              <h2 className="perf-h2 text-text-main">{CHART_TITLE[period]}</h2>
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
      {/* 회고: 주간 = 이번 주(+ 한 주씩 더 보기), 전체 = 시작일부터 지금까지(시안 perf.html per=a). */}
      {period === 'week' ? (
        <>
          <TeacherLettersSection
            letters={letters.filter(
              (letter) => !retroDates.has(letter.at.slice(0, 10))
            )}
            onOpen={(id) => void teacherLetters.open(id)}
          />
          <RetroSection
            view={weekRetroView}
            title={retroTitle}
            onLoadOlder={() => void loadOlder()}
            loadingOlder={loadingOlder}
            rows={[
              ...(retro?.retrospects ?? []).map((item) => ({
                id: item.id,
                reflectDate: item.reflectDate,
                mood: item.mood,
                text: item.content,
                aiSummary: item.aiSummary,
                teacherLetters: lettersOn(item.reflectDate),
              })),
              ...olderRows.map((row) => ({
                ...row,
                teacherLetters: lettersOn(row.reflectDate),
              })),
            ]}
            onOpenLetter={(id) => void teacherLetters.open(id)}
            summary={retro?.aiSummary ?? null}
          />
        </>
      ) : periodsQuery.isPending ? null : program ? (
        <TotalRetros
          {...totalProps}
          startDate={program.startedOn}
        />
      ) : (
        <TotalRetrosFromSignup
          {...totalProps}
          fallbackStart={periodsQuery.data?.weeklyKinds?.[0]?.weekStart ?? null}
        />
      )}
      {/* 시안 perf.html:102 '주마다 묶어 보기': 주 · 종류별 횟수 · 사진 · 내 한 줄 · 선생님 한마디(값이 없는 칸은 빈 문구). */}
      <WeekGroups
        title={period === 'total' ? '지금까지 묶어 보기' : undefined}
        weeks={programWeeks.map((week) => ({
          ...week,
          // 방금 남긴 회고는 이번 주 조회가 먼저 안다. 지난 주는 성과 응답의 주별 값을 쓴다.
          reflectionLine:
            (retro && mondayOf(retro.weekOf) === week.weekStart
              ? currentLine
              : null) ?? week.reflectionLine,
          teacherLine:
            messages.find((message) => message.weekStart === week.weekStart)
              ?.text ?? null,
        }))}
      />
    </div>
  );
};
