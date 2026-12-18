'use client';

import { useState } from 'react';

import { MiniSpinner } from '@/shared/components/loading';
import { Button, StatusBadge } from '@/shared/components/ui';
import { extractText } from '@/shared/lib';
import { ArrowLeft, Bot } from 'lucide-react';

import { useMyOpenChallengeDetailQuery } from '../../hooks/use-open-challenge';

type HistoryListPanelProps = {
  challengeId: string | number;
  /** 목록 아래 "도전 내역 전체 보기"(공유한 풀이까지 보는 큰 창). 없으면 단추를 만들지 않는다. */
  onOpenFull?: () => void;
};

const resultLabel = (isCorrect: boolean | null) =>
  isCorrect === null ? '채점 전' : isCorrect ? '정답' : '오답';

const monthDay = (iso: string | null) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}/${date.getDate()}`;
};

const minutesBetween = (
  startedAt: string | null,
  completedAt: string | null
) => {
  if (!startedAt || !completedAt) return null;
  const diff = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  if (Number.isNaN(diff) || diff <= 0) return null;
  return Math.max(1, Math.round(diff / 60000));
};

/**
 * 시안 solve.html:747 "예전 풀이" 창(A090): 같은 문제를 푼 적이 있는 풀이가 목록으로 나오고, 하나를 누르면 같은 창에서 크게 열린다.
 * 닫기 대신 "← 목록" 으로 돌아온다(시안은 새로고침이라 풀던 내용이 사라졌다 — 앱은 지우지 않는다).
 */
export const HistoryListPanel = ({
  challengeId,
  onOpenFull,
}: HistoryListPanelProps) => {
  const { data, isLoading, isError } = useMyOpenChallengeDetailQuery(
    String(challengeId)
  );
  const [openId, setOpenId] = useState<string | null>(null);
  if (isLoading) {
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
  const attempts = data.attempts.filter(
    (attempt) => attempt.status === 'COMPLETED'
  );
  if (attempts.length === 0 && data.reviews.length === 0) {
    return (
      <p className="font-body2-normal text-gray-9">
        아직 이 문제를 푼 기록이 없어요.
      </p>
    );
  }
  const selected = attempts.find(
    (attempt) => String(attempt.attemptId) === openId
  );
  if (selected) {
    const minutes = minutesBetween(selected.startedAt, selected.completedAt);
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
          <StatusBadge
            label={resultLabel(selected.isCorrect)}
            variant={
              selected.isCorrect === null
                ? 'default'
                : selected.isCorrect
                  ? 'success'
                  : 'warning'
            }
          />
          <span className="font-body2-heading text-text-main">
            {monthDay(selected.completedAt)}
            {minutes ? ` · ${minutes}분` : ''}
          </span>
          {selected.usedAi && (
            <span className="text-gray-8 bg-gray-1 inline-flex items-center gap-1 rounded px-2 py-1 text-xs">
              <Bot size={14} />
              AI 사용
            </span>
          )}
        </div>
        <dl className="font-body2-normal grid grid-cols-2 gap-3">
          <div>
            <dt className="text-gray-8">제출한 답</dt>
            <dd className="text-text-main font-body2-heading mt-1">
              {selected.selectedAnswer ?? '-'}
            </dd>
          </div>
          <div>
            <dt className="text-gray-8">쓴 힌트 단계</dt>
            <dd className="text-text-main font-body2-heading mt-1">
              {selected.maxUsedHintStep ?? '-'}
            </dd>
          </div>
        </dl>
        {data.reviews.length > 0 && (
          <div className="flex flex-col gap-2">
            <h4 className="font-body2-heading">공유한 풀이</h4>
            {data.reviews.map((review) => (
              <p
                key={review.reviewId}
                className="bg-gray-1/50 font-body2-normal rounded-xl p-3 whitespace-pre-wrap"
              >
                {extractText(review.content)}
              </p>
            ))}
          </div>
        )}
      </section>
    );
  }
  return (
    <section
      aria-label="예전 풀이"
      data-testid="history-list"
      className="gap-content-gap flex flex-col"
    >
      <ul className="gap-inline-gap flex flex-col">
        {attempts.map((attempt) => {
          const minutes = minutesBetween(
            attempt.startedAt,
            attempt.completedAt
          );
          return (
            <li key={attempt.attemptId}>
              <button
                type="button"
                data-testid="history-item"
                onClick={() => setOpenId(String(attempt.attemptId))}
                className="border-line-line1 hover:bg-gray-1 min-h-touch-min font-body2-normal flex w-full cursor-pointer items-center gap-3 rounded-xl border bg-white px-3 py-2 text-left"
              >
                {/* 시안 solve.html #w-hist li: 왼쪽 작은 그림 칸 · 가운데 날짜·걸린 시간과 한 줄 · 오른쪽 결과 칩 */}
                <span
                  aria-hidden
                  className="bg-gray-2 size-10 shrink-0 rounded-lg"
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="font-body2-heading text-text-main">
                    {monthDay(attempt.completedAt) || '날짜 없음'}
                    {minutes ? ` · ${minutes}분` : ''}
                  </b>
                  {attempt.selectedAnswer && (
                    <small className="text-gray-9 font-caption-normal truncate">
                      제출 답 {attempt.selectedAnswer}
                    </small>
                  )}
                </span>
                <span
                  className={
                    attempt.isCorrect === false
                      ? 'bg-orange-1 text-orange-11 font-caption-heading shrink-0 rounded-md px-2 py-0.5'
                      : 'bg-gray-2 text-gray-9 font-caption-heading shrink-0 rounded-md px-2 py-0.5'
                  }
                >
                  {resultLabel(attempt.isCorrect)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {onOpenFull && (
        <Button
          type="button"
          variant="outlined"
          onClick={onOpenFull}
        >
          도전 내역 보기
        </Button>
      )}
    </section>
  );
};
