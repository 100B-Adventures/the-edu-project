'use client';

import { type ReactNode, useRef, useState } from 'react';

import Link from 'next/link';

import { monthDayLabel } from '@/features/app-shell/model/format';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';

import { type LetterView, TeacherLetterCard } from './teacher-letter-card';

type Mood = 'TIRED' | 'OKAY' | 'FOCUSED';
export type RetroRow = {
  id: number;
  reflectDate: string;
  mood: Mood | null;
  text: string | null;
  aiSummary?: string | null;
  teacherLetters?: LetterView[];
};

// 내 학습의 기분 칩(weekly-retro-card)과 같은 말. 서버 값이 3종이라 지침·막막은 둘 다 TIRED 이고 첫 칩 '지침' 으로 읽는다.
const MOOD_LABEL: Record<Mood, string> = {
  TIRED: '지침',
  OKAY: '아쉬움',
  FOCUSED: '뿌듯',
};
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const weekdayOf = (iso: string) =>
  WEEKDAYS[new Date(`${iso.slice(0, 10)}T00:00:00Z`).getUTCDay()];
const FIRST_COUNT = 4;

/** 이번 주 월요일(기기 시각)의 yyyy-MM-dd. */
const thisMonday = () => {
  const day = new Date();
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
};

const dayOf = (iso: string) => String(Number(iso.slice(8, 10)));

/** 시안 perf.html `.ai` — 옅은 남색 상자에 둥근 AI 표시와 한 줄. */
const AiLine = ({
  children,
  testId,
  className,
}: {
  children: ReactNode;
  testId?: string;
  className?: string;
}) => (
  <p
    data-testid={testId}
    className={cn(
      'rounded-card font-body2-normal text-text-main flex items-start gap-2.5 bg-indigo-50 px-3 py-2.5',
      className
    )}
  >
    <b className="bg-ai-mark font-caption-heading grid size-7 shrink-0 place-items-center rounded-full text-white">
      AI
    </b>
    <span className="min-w-0 self-center">{children}</span>
  </p>
);

/** 시안 perf.html:23-30 `.rt` — 96px 날짜 칸 + 본문. 기분은 글자로만 말한다(색 평가 없음). */
const RetroCard = ({
  row,
  onOpenLetter,
}: {
  row: RetroRow;
  onOpenLetter?: (id: number) => void;
}) => (
  <li
    data-testid="perf-retro-card"
    className="border-line-line1 rounded-section shell:grid-cols-[6rem_minmax(0,1fr)] grid grid-cols-[4rem_minmax(0,1fr)] overflow-hidden border bg-white"
  >
    <div className="bg-gray-1 border-line-line1 gap-inline-gap-xs flex flex-col items-center justify-center border-r p-2">
      <small className="font-caption-normal text-gray-9">
        {monthDayLabel(row.reflectDate).split(' ')[0]}
      </small>
      <b className="font-headline2-heading text-text-main numeric-tabular">
        {dayOf(row.reflectDate)}
      </b>
      <small className="font-caption-normal text-gray-9">
        {weekdayOf(row.reflectDate)}
      </small>
      {row.mood && (
        <span className="font-caption-heading border-line-line1 rounded-pill border bg-white px-2 py-0.5">
          {MOOD_LABEL[row.mood]}
        </span>
      )}
    </div>
    <div className="p-card-pad">
      {row.text && (
        <p className="font-body1-heading text-text-main">
          <small className="font-caption-heading text-gray-9 block">
            내 회고
          </small>
          {row.text}
        </p>
      )}
      {row.aiSummary ? (
        <AiLine
          testId="perf-retro-ai"
          className="mt-2"
        >
          {row.aiSummary}
        </AiLine>
      ) : (
        <AiLine
          testId="perf-retro-ai-empty"
          className="text-gray-9 mt-2"
        >
          AI 한 줄을 준비 중이에요
        </AiLine>
      )}
      {(row.teacherLetters ?? []).map((letter) => (
        <div
          key={`${letter.source ?? 'letter'}-${letter.id}`}
          className="mt-3"
        >
          <TeacherLetterCard
            letter={letter}
            onOpen={onOpenLetter}
          />
        </div>
      ))}
    </div>
  </li>
);

type Filter = 'all' | 'teacher' | 'tired';

/** 필터·펼침·편지로 보였던 날. 화면이 들고 있으면 구획을 다시 그려도(기간 탭 왕복) 남는다. */
export const useRetroViewState = () => {
  const [filter, setFilter] = useState<Filter>('all');
  const [expanded, setExpanded] = useState(false);
  const shownUnread = useRef(new Set<number>());
  return { filter, setFilter, expanded, setExpanded, shownUnread };
};

/**
 * 시안 perf.html:98-100·126-129 — 제목 줄(기간·개수·칩) → 요약 카드(.rsum) → 하루 회고 카드 → 더 보기(.more).
 * 회고 API 의 AI 요약과 받은 메시지 API 의 선생님 편지를 날짜로 묶어 한 카드에 보여 준다.
 */
export const RetroSection = ({
  title,
  rows,
  summary,
  onLoadOlder,
  loadingOlder = false,
  onOpenLetter,
  total = false,
  loading = false,
  onRetry,
  view,
}: {
  title: string;
  rows: RetroRow[];
  summary: string | null;
  /** 이전 주 회고를 더 받아 온다(A156). 없으면 숨은 회고만 펼친다. */
  onLoadOlder?: () => void;
  loadingOlder?: boolean;
  onOpenLetter?: (id: number) => void;
  /** '전체' 탭: 받은 회고를 접지 않고 요약 칸의 기간·개수를 전체로 쓴다. */
  total?: boolean;
  loading?: boolean;
  /** 일부 기간을 못 불러왔을 때만 준다. */
  onRetry?: () => void;
  view?: ReturnType<typeof useRetroViewState>;
}) => {
  const ownView = useRetroViewState();
  const { filter, setFilter, expanded, setExpanded, shownUnread } =
    view ?? ownView;
  // 서버는 날짜 오름차순으로 준다. 화면은 최신 날부터 보여 준다(시안 perf.html 11/20 → 19 → 17).
  const sorted = [...rows].sort((a, b) =>
    b.reflectDate.localeCompare(a.reflectDate)
  );
  // 이번에 안 읽은 편지로 보였던 날은 읽은 뒤에도 접힌 목록에 남긴다(누르자마자 카드가 사라지지 않게).
  for (const row of rows) {
    if (row.teacherLetters?.some((letter) => letter.unread))
      shownUnread.current.add(row.id);
  }
  const letterCount = rows.reduce(
    (count, row) => count + (row.teacherLetters?.length ?? 0),
    0
  );
  const filtered = sorted.filter((row) => {
    if (filter === 'teacher') return Boolean(row.teacherLetters?.length);
    if (filter === 'tired') return row.mood === 'TIRED';
    return true;
  });
  // 접힌 상태는 최신 4개와 안 읽은 편지가 있던 날.
  const showAll = total || expanded;
  const visible = showAll
    ? filtered
    : filtered.filter(
        (row, index) => index < FIRST_COUNT || shownUnread.current.has(row.id)
      );
  return (
    <section
      aria-label={title}
      data-testid="perf-retro"
      className="gap-content-gap flex flex-col"
    >
      <div className="gap-inline-gap flex flex-wrap items-baseline">
        <h2 className="perf-h2 text-text-main">{title}</h2>
        <small className="font-body2-heading text-gray-9">
          {rows.length}개 · 선생님 편지 {letterCount}
        </small>
        {
          <div
            role="group"
            aria-label="회고 거르기"
            className="gap-inline-gap-xs shell:ml-auto shell:w-auto flex w-full"
          >
            {(
              [
                ['all', '전체'],
                ['teacher', '선생님 편지'],
                ['tired', '막막했던 날'],
              ] as const
            ).map(([id, label]) => (
              <Button
                key={id}
                aria-pressed={filter === id}
                variant={filter === id ? 'primary' : 'outlined'}
                size="chip"
                onClick={() => setFilter(id)}
                className={
                  filter === id
                    ? 'perf-filter bg-gray-12 border-gray-12 hover:bg-gray-12'
                    : 'perf-filter'
                }
              >
                {label}
              </Button>
            ))}
          </div>
        }
      </div>
      {onRetry && !loading && (
        <div
          role="alert"
          className="border-line-line1 rounded-section p-block-gap gap-inline-gap flex flex-col items-center border border-dashed text-center"
        >
          <p className="font-body2-normal text-gray-9">
            일부 기간의 회고를 불러오지 못했어요
          </p>
          <Button
            variant="outlined"
            size="small"
            onClick={onRetry}
          >
            다시 불러오기
          </Button>
        </div>
      )}
      {loading ? (
        <p
          role="status"
          className="font-body2-normal text-gray-9 p-block-gap text-center"
        >
          회고를 불러오는 중이에요
        </p>
      ) : rows.length === 0 && onRetry ? null : rows.length === 0 &&
        total &&
        onLoadOlder ? (
        <p className="border-line-line1 rounded-section font-body2-normal text-gray-9 p-block-gap border border-dashed text-center">
          이 기간에는 남긴 회고가 없어요. 이전 회고를 더 불러와 보세요.
        </p>
      ) : rows.length === 0 ? (
        <div className="border-line-line1 rounded-section p-block-gap border border-dashed text-center">
          <b className="font-body1-heading text-text-main block">
            아직 남긴 회고가 없어요
          </b>
          <p className="font-body2-normal text-gray-9">
            내 학습에서 오늘 회고를 한 줄 남기면 여기에 모여요
          </p>
          <Link
            href={PRIVATE.DASHBOARD.STUDENT}
            className="font-body2-heading text-orange-11 min-h-touch-min inline-flex items-center"
          >
            오늘 회고 쓰기
          </Link>
        </div>
      ) : filter === 'teacher' && filtered.length === 0 ? (
        <div className="border-line-line1 rounded-section p-block-gap border border-dashed text-center">
          <b className="font-body1-heading text-text-main block">
            받은 선생님 편지가 없어요
          </b>
          <p className="font-body2-normal text-gray-9">
            선생님 편지가 오면 회고와 함께 여기에 모여요
          </p>
        </div>
      ) : (
        <ul className="gap-content-gap flex flex-col">
          {filter === 'all' && (
            // 시안 .rt.rsum: 왼쪽 날짜 칸(이번 주 · 개수 · 회고 · 요약) + AI 요약 상자
            <li
              data-testid="perf-retro-summary"
              className="rounded-section border-odok-acc-line bg-orange-1 shell:grid-cols-[6rem_minmax(0,1fr)] grid grid-cols-[4rem_minmax(0,1fr)] overflow-hidden border"
            >
              <div className="bg-gray-1 border-line-line1 gap-inline-gap-xs flex flex-col items-center justify-center border-r p-2">
                <small className="font-caption-normal text-gray-9">
                  {total ? '전체' : '이번 주'}
                </small>
                <b className="font-headline2-heading text-text-main numeric-tabular">
                  {total
                    ? rows.length
                    : rows.filter((row) => row.reflectDate >= thisMonday())
                        .length}
                </b>
                <small className="font-caption-normal text-gray-9">회고</small>
                <span className="font-caption-heading border-line-line1 rounded-pill border bg-white px-2 py-0.5">
                  요약
                </span>
              </div>
              <div className="p-card-pad">
                <AiLine>
                  {summary ??
                    `회고가 더 쌓이면 ${total ? '전체' : '이번 주'} AI 요약이 보여요.`}
                </AiLine>
              </div>
            </li>
          )}
          {visible.map((row) => (
            <RetroCard
              key={row.id}
              row={row}
              onOpenLetter={onOpenLetter}
            />
          ))}
        </ul>
      )}
      {/* 시안 perf.html:101 `.more` 는 data-s 가 없어 빈 상태에서도 보인다. 이번 주가 비어도 이전 주로 갈 수 있어야 한다(A156). */}
      {!loading &&
        (rows.length > 0 || onLoadOlder) &&
        (showAll ? onLoadOlder : true) && (
          <Button
            variant="outlined"
            size="medium"
            data-testid="perf-retro-more"
            isLoading={loadingOlder}
            onClick={() => {
              if (!showAll && filtered.length > visible.length) {
                setExpanded(true);
                return;
              }
              setExpanded(true);
              onLoadOlder?.();
            }}
            className="w-full border-dashed"
          >
            {!showAll && filtered.length > visible.length
              ? `이전 회고 ${filtered.length - visible.length}개 더 보기`
              : '이전 회고 더 보기'}
          </Button>
        )}
    </section>
  );
};
