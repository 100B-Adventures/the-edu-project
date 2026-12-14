'use client';

import { useState } from 'react';

import Link from 'next/link';

import { monthDayLabel } from '@/features/app-shell/model/format';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';

type Mood = 'TIRED' | 'OKAY' | 'FOCUSED';
export type RetroRow = {
  id: number;
  reflectDate: string;
  mood: Mood | null;
  text: string | null;
  aiSummary?: string | null;
  teacherLetters?: Array<{ id: number; text: string; at: string }>;
};

const MOOD_LABEL: Record<Mood, string> = {
  TIRED: '지쳤어요',
  OKAY: '보통이에요',
  FOCUSED: '집중했어요',
};
const FIRST_COUNT = 4;

const dayOf = (iso: string) => String(Number(iso.slice(8, 10)));

/** 시안 perf.html:23-30 `.rt` — 96px 날짜 칸 + 본문. 기분은 글자로만 말한다(색 평가 없음). */
const RetroCard = ({ row }: { row: RetroRow }) => (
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
      {row.mood && (
        <span className="font-caption-heading border-line-line1 rounded-pill border bg-white px-2 py-0.5">
          {MOOD_LABEL[row.mood]}
        </span>
      )}
    </div>
    <div className="p-card-pad">
      {row.text && (
        <p className="font-body1-heading text-text-main">{row.text}</p>
      )}
      {row.aiSummary && (
        <p
          data-testid="perf-retro-ai"
          className="bg-orange-1 rounded-row font-body2-normal text-text-main mt-2 px-3 py-2"
        >
          <b className="font-caption-heading text-orange-9 mr-2">AI</b>
          {row.aiSummary}
        </p>
      )}
      {!row.aiSummary && (
        <p
          data-testid="perf-retro-ai-empty"
          className="rounded-row font-body2-normal text-gray-9 mt-2 bg-indigo-50 px-3 py-2"
        >
          <b className="font-caption-heading mr-2 text-indigo-700">AI</b>
          AI 한 줄을 준비 중이에요
        </p>
      )}
      {(row.teacherLetters ?? []).map((letter) => (
        <div
          key={letter.id}
          data-testid="perf-teacher-letter"
          className="bg-orange-1 border-orange-4 rounded-row font-body2-normal text-text-main mt-2 border px-3 py-2"
        >
          <div className="font-caption-heading text-orange-10 mb-1 flex justify-between">
            <span>선생님 편지</span>
            <time>{monthDayLabel(letter.at.slice(0, 10))}</time>
          </div>
          {letter.text}
        </div>
      ))}
    </div>
  </li>
);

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
}: {
  title: string;
  rows: RetroRow[];
  summary: string | null;
  /** 이전 주 회고를 더 받아 온다(A156). 없으면 숨은 회고만 펼친다. */
  onLoadOlder?: () => void;
  loadingOlder?: boolean;
}) => {
  const [filter, setFilter] = useState<'all' | 'teacher' | 'tired'>('all');
  const [expanded, setExpanded] = useState(false);
  const letterCount = rows.reduce(
    (count, row) => count + (row.teacherLetters?.length ?? 0),
    0
  );
  const filtered = rows.filter((row) => {
    if (filter === 'teacher') return Boolean(row.teacherLetters?.length);
    if (filter === 'tired') return row.mood === 'TIRED';
    return true;
  });
  const visible = expanded ? filtered : filtered.slice(0, FIRST_COUNT);
  return (
    <section
      aria-label={title}
      data-testid="perf-retro"
      className="gap-content-gap flex flex-col"
    >
      <div className="gap-inline-gap flex flex-wrap items-baseline">
        <h2 className="font-headline2-heading text-text-main">{title}</h2>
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
                    ? 'bg-gray-12 border-gray-12 hover:bg-gray-12'
                    : ''
                }
              >
                {label}
              </Button>
            ))}
          </div>
        }
      </div>
      {rows.length === 0 ? (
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
            <li
              data-testid="perf-retro-summary"
              className="rounded-section border-orange-4 bg-orange-1 p-card-pad font-body2-normal text-text-main border"
            >
              <b className="font-caption-heading mr-2 text-indigo-700">AI</b>
              {summary ?? '회고가 더 쌓이면 이번 주 AI 요약이 보여요.'}
            </li>
          )}
          {visible.map((row) => (
            <RetroCard
              key={row.id}
              row={row}
            />
          ))}
        </ul>
      )}
      {/* 시안 perf.html:101 `.more` 는 data-s 가 없어 빈 상태에서도 보인다. 이번 주가 비어도 이전 주로 갈 수 있어야 한다(A156). */}
      {(rows.length > 0 || onLoadOlder) && (expanded ? onLoadOlder : true) && (
        <Button
          variant="outlined"
          size="medium"
          data-testid="perf-retro-more"
          isLoading={loadingOlder}
          onClick={() => {
            if (!expanded && filtered.length > FIRST_COUNT) {
              setExpanded(true);
              return;
            }
            setExpanded(true);
            onLoadOlder?.();
          }}
          className="w-full border-dashed"
        >
          {!expanded && filtered.length > FIRST_COUNT
            ? `이전 회고 ${filtered.length - FIRST_COUNT}개 더 보기`
            : '이전 회고 더 보기'}
        </Button>
      )}
    </section>
  );
};
