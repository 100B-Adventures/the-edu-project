'use client';

import Image from 'next/image';

import type { ChallengeDetail } from '@/entities/open-challenge';
import type { SolutionNoteDetail } from '@/entities/solution-note';
import { cn } from '@/shared/lib';

import { NOTE_LABEL_TEXT } from '../../review/review-labels';

const CIRCLED: Record<string, string> = {
  '1': '①',
  '2': '②',
  '3': '③',
  '4': '④',
  '5': '⑤',
};

const Labels = ({
  detail,
  diffCount,
}: {
  detail: SolutionNoteDetail;
  diffCount: number;
}) => (
  <div className="flex flex-wrap gap-2">
    <span
      className="rounded-pill font-caption-heading min-h-badge-min bg-system-success-alt text-system-success-text inline-flex items-center px-3"
      data-testid="note-posted-chip"
    >
      풀이노트에 올렸어요
    </span>
    {detail.isCorrect !== null && (
      <span
        className={cn(
          'rounded-pill font-caption-heading min-h-badge-min inline-flex items-center px-3',
          detail.isCorrect
            ? 'bg-system-success-alt text-system-success-text'
            : 'bg-orange-1 text-orange-10'
        )}
      >
        {detail.isCorrect ? '맞았어요' : '틀렸어요'}
      </span>
    )}
    {detail.submittedAnswer && (
      <span
        className="rounded-pill font-caption-heading min-h-badge-min bg-orange-1 text-orange-10 inline-flex items-center px-3"
        data-testid="note-submitted-chip"
      >
        제출 답 {CIRCLED[detail.submittedAnswer] ?? detail.submittedAnswer} ·
        해설과 견줘 보기
      </span>
    )}
    {diffCount > 0 && (
      <span
        className="font-caption-heading text-orange-10 border-orange-9 rounded-pill border px-3 py-1"
        data-testid="diff-count"
      >
        다른 곳 {diffCount}
      </span>
    )}
    {detail.labels
      .filter((label) => !CANVAS_LABELS.includes(label))
      .map((label) => (
        <span
          key={label}
          className="rounded-pill font-caption-heading border-line-line2 text-text-sub1 min-h-badge-min inline-flex items-center border bg-white px-3"
        >
          {NOTE_LABEL_TEXT[label] ?? label}
        </span>
      ))}
  </div>
);

/** 제출 순서 이름표는 필기 칸 위(PadTags)에 둔다. */
const CANVAS_LABELS = [
  'SUBMITTED_BEFORE_EXPLANATION',
  'SUBMITTED_AFTER_EXPLANATION',
];

/** 필기 칸 위의 이름표(시안 solve.html `.ptag`): 해설 보기 전/보고 낸 풀이 · 1회독 상태. */
export const PadTags = ({ detail }: { detail: SolutionNoteDetail }) => {
  const round =
    detail.isCorrect === true
      ? '맞혔어요 · 1회독'
      : detail.isCorrect === false && !detail.wrongAnswer?.reviewCount
        ? '1회독 전 · 백지 다시 풀기 남음'
        : null;
  const labels = detail.labels.filter((label) => CANVAS_LABELS.includes(label));
  if (!round && labels.length === 0) return null;
  return (
    <div
      data-testid="note-pad-tags"
      className="flex flex-wrap gap-1.5 px-3 py-1"
    >
      {labels.map((label) => (
        <span
          key={label}
          className="rounded-pill font-caption-heading border-line-line2 text-text-sub1 min-h-badge-min inline-flex items-center border bg-white px-3"
        >
          {NOTE_LABEL_TEXT[label]}
        </span>
      ))}
      {round && (
        <span
          className={`rounded-pill font-caption-heading min-h-badge-min inline-flex items-center px-3 ${
            detail.isCorrect
              ? 'bg-system-success-alt text-system-success-text'
              : 'bg-orange-1 text-orange-10'
          }`}
        >
          {round}
        </span>
      )}
    </div>
  );
};

/**
 * 풀이노트(제출 뒤)의 왼쪽 칸: 푼 문제 그대로(번호·글·그림)와 이 풀이의 이름표.
 * 문제를 한 줄로 접던 띠는 시안에 없어 걷었다(시안 solve.html 제출 뒤는 문제 칸이 그대로 열려 있다).
 */
export const SolutionNoteProblem = ({
  detail,
  challenge,
  diffCount,
}: {
  detail: SolutionNoteDetail;
  challenge: ChallengeDetail | undefined;
  diffCount: number;
}) => (
  <div className="p-card-pad gap-content-gap flex flex-col">
    <Labels
      detail={detail}
      diffCount={diffCount}
    />
    {challenge && (
      <>
        <p className="font-body1-heading text-text-main">
          {challenge.questionNumber !== null && `${challenge.questionNumber}. `}
          <span className="font-body1-normal leading-relaxed whitespace-pre-line">
            {challenge.questionText}
          </span>
        </p>
        {challenge.questionImageUrl && (
          <span className="relative block h-80 w-full">
            <Image
              src={challenge.questionImageUrl}
              alt="문제"
              fill
              unoptimized
              className="object-contain object-left"
            />
          </span>
        )}
      </>
    )}
    {/* '다시 풀기' 단추 없음(컨트롤러 결정 12-20): 시안 solve.html·정의서 N7 은 '백지에 다시 풀기'(→ day.blank, D-158)만 정한다. ?retry=1 주소는 58일 과정이 써서 남긴다. */}
    {/* '익명 공개' 단추 없음(컨트롤러 결정 12-20): PRD 3.1.9 1160·1364·1461행이 풀이노트 공개를 범위 밖으로 뺐다. 저장 데이터·API 는 그대로 둔다. */}
  </div>
);
