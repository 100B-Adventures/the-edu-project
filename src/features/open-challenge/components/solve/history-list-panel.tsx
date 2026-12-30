'use client';

import { useState } from 'react';

import Link from 'next/link';

import {
  solutionNoteKeys,
  solutionNoteRepository,
} from '@/entities/solution-note';
import { STUCK_REASON_LABEL } from '@/features/review/review-labels';
import { MiniSpinner } from '@/shared/components/loading';
import { Button } from '@/shared/components/ui';
import { useIsRestoring, useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';

import { useMyOpenChallengeDetailQuery } from '../../hooks/use-open-challenge';
import {
  SharedDrawingWithdraw,
  findSharedDrawing,
} from './shared-drawing-withdraw';

type HistoryListPanelProps = {
  challengeId: string | number;
};

const monthDay = (iso: string | null | undefined) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}/${date.getDate()}`;
};

const minutesOf = (seconds: number) =>
  seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : null;

type Item = {
  solutionNoteId: number;
  submittedAt?: string | null;
  isCorrect: boolean | null;
  labels: string[];
  thumbUrl: string | null;
  elapsedSeconds: number;
  stuckReasons: string[];
  teacherPinCount: number;
};

/**
 * 카드 둘째 줄(시안 v3.1.11): 막힌 이유(있으면 그 이름), 선생님 핀이 있으면 " · 선생님 핀 N".
 * 막힌 이유도 핀도 없고 해설을 보고 냈으면 "해설 보고 낸 풀이"(PRD AC-60j·60q).
 */
export const historySubline = (item: Item): string => {
  const parts: string[] = [];
  const reasons = item.stuckReasons
    .map((code) => STUCK_REASON_LABEL[code])
    .filter(Boolean);
  if (reasons.length > 0) parts.push(reasons.join(' · '));
  if (item.teacherPinCount > 0) parts.push(`선생님 핀 ${item.teacherPinCount}`);
  if (
    parts.length === 0 &&
    item.labels.includes('SUBMITTED_AFTER_EXPLANATION')
  ) {
    parts.push('해설 보고 낸 풀이');
  }
  return parts.join(' · ');
};

const resultLabel = (isCorrect: boolean | null) =>
  isCorrect === null ? '채점 전' : isCorrect ? '맞음' : '틀림';

const Thumb = ({ url, size }: { url: string | null; size: string }) => (
  <span
    aria-hidden
    className={`bg-gray-2 shrink-0 rounded-lg bg-cover bg-center ${size}`}
    style={url ? { backgroundImage: `url(${url})` } : undefined}
  />
);

/**
 * 시안 solve.html #w-hist(v3.1.11) "예전 풀이" 창: 같은 문제를 푼 풀이노트가 카드 목록으로 나오고,
 * 하나를 누르면 같은 창에서 크게 열린다. 닫기 대신 "← 목록" 으로 돌아온다.
 */
const HistoryList = ({ challengeId }: HistoryListPanelProps) => {
  const { data: detail } = useMyOpenChallengeDetailQuery(String(challengeId));
  // 내릴 손풀이가 위에 있으면 '기록이 없어요' 라고 하지 않는다.
  const hasShared = !!findSharedDrawing(detail?.reviews);
  const id = Number(challengeId);
  const { data, isLoading, isError } = useQuery({
    queryKey: solutionNoteKeys.byChallenge(id),
    queryFn: () => solutionNoteRepository.getHistory(id),
    enabled: Number.isInteger(id) && id > 0,
  });
  const [openId, setOpenId] = useState<number | null>(null);
  // 하이드레이션 중에는 조회 시작 전이라 isLoading 이 false 다. 아직 안 받은 것을 실패로 말하지 않는다.
  const isRestoring = useIsRestoring();
  if (isLoading || isRestoring) {
    return (
      <div className="flex justify-center py-6">
        <MiniSpinner />
      </div>
    );
  }
  if (isError || !data) {
    return (
      <p className="font-body2-normal text-gray-9">
        예전 풀이를 불러오지 못했어요.
      </p>
    );
  }
  const items = data.items as Item[];
  if (items.length === 0 && !hasShared) {
    return (
      <p className="font-body2-normal text-gray-9">
        아직 이 문제를 푼 기록이 없어요.
      </p>
    );
  }
  const selected = items.find((item) => item.solutionNoteId === openId);
  if (selected) {
    const minutes = minutesOf(selected.elapsedSeconds);
    const sub = historySubline(selected);
    return (
      <section
        aria-label="예전 풀이 크게 보기"
        data-testid="history-detail"
        className="gap-content-gap flex flex-col"
      >
        <Button
          type="button"
          variant="outlined"
          size="compact"
          className="self-start"
          data-testid="history-back"
          onClick={() => setOpenId(null)}
        >
          <ArrowLeft
            size={16}
            aria-hidden
          />
          목록
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-body2-heading text-text-main">
            {monthDay(selected.submittedAt)}
            {minutes ? ` · ${minutes}분` : ''}
          </span>
          <span className="font-caption-heading bg-gray-2 text-gray-9 rounded-md px-2 py-0.5">
            {resultLabel(selected.isCorrect)}
          </span>
        </div>
        {sub && <p className="font-body2-normal text-gray-9">{sub}</p>}
        {selected.thumbUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={selected.thumbUrl}
            alt="그때 쓴 풀이"
            className="border-line-line1 w-full rounded-xl border"
          />
        )}
        <Link
          href={`/dashboard/student/solution-notes/${selected.solutionNoteId}`}
          className="font-body2-heading text-orange-10 underline"
        >
          풀이노트로 열기
        </Link>
      </section>
    );
  }
  return (
    <section
      aria-label="예전 풀이"
      data-testid="history-list"
      className="gap-content-gap flex flex-col"
    >
      <ul className="divide-line-line1 flex flex-col divide-y">
        {items.map((item) => {
          const minutes = minutesOf(item.elapsedSeconds);
          const sub = historySubline(item);
          return (
            <li key={item.solutionNoteId}>
              <button
                type="button"
                data-testid="history-item"
                onClick={() => setOpenId(item.solutionNoteId)}
                className="hover:bg-gray-1 min-h-touch-min font-body2-normal flex w-full cursor-pointer items-center gap-3 px-1 py-2.5 text-left"
              >
                <Thumb
                  url={item.thumbUrl}
                  size="size-10"
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="font-body2-heading text-text-main">
                    {monthDay(item.submittedAt) || '날짜 없음'}
                    {minutes ? ` · ${minutes}분` : ''}
                  </b>
                  {sub && (
                    <small className="text-gray-9 font-caption-normal truncate">
                      {sub}
                    </small>
                  )}
                </span>
                <span
                  className={
                    item.isCorrect === false
                      ? 'bg-orange-1 text-orange-11 font-caption-heading shrink-0 rounded-md px-2 py-0.5'
                      : 'bg-gray-2 text-gray-9 font-caption-heading shrink-0 rounded-md px-2 py-0.5'
                  }
                >
                  {resultLabel(item.isCorrect)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export const HistoryListPanel = ({ challengeId }: HistoryListPanelProps) => (
  <div className="gap-content-gap flex flex-col">
    {/* 목록이 길어(수십 건) 아래에 두면 안 보인다. */}
    <SharedDrawingWithdraw challengeId={String(challengeId)} />
    <HistoryList challengeId={challengeId} />
  </div>
);
