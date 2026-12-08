'use client';

import { useCallback } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { useSlice3Resource } from '@/features/mvp-h-slice3/hooks/use-slice3-resource';
import { challengeAssignments } from '@/features/mvp-h-slice3/model/program-progress';
import { useOpenChallengeDetailQuery } from '@/features/open-challenge/hooks/use-open-challenge';
import { PUBLIC } from '@/shared/constants';
import { cn } from '@/shared/lib';

const RequiredRow = ({
  challengeId,
  done,
}: {
  challengeId: number;
  done: boolean;
}) => {
  const detail = useOpenChallengeDetailQuery(String(challengeId));
  const name =
    detail.data?.topic ?? detail.data?.subject ?? `문제 ${challengeId}`;
  const photo = detail.data?.questionImageUrl ?? null;
  return (
    <li>
      <Link
        href={PUBLIC.OPEN_CHALLENGE.DETAIL(challengeId)}
        data-testid={`review-required-${challengeId}`}
        className={cn(
          'border-line-line1 rounded-card min-h-touch-min gap-grid-gap p-card-pad grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center border bg-white',
          done && 'bg-gray-1'
        )}
      >
        {/* 시안 review.html .req .rl img: 72x54 문제 사진. 값이 없으면 빈 자리로 둔다. */}
        <span
          data-testid="review-required-thumb"
          className="border-line-line1 bg-gray-1 rounded-row relative block h-14 w-18 overflow-hidden border"
        >
          {photo && (
            <Image
              src={photo}
              alt=""
              fill
              unoptimized
              className="object-cover object-top-left"
            />
          )}
        </span>
        <span className="flex min-w-0 flex-col">
          <small className="font-caption-heading text-orange-10">
            필수 · 새로 풀기
          </small>
          <b className="font-body2-heading text-text-main truncate">{name}</b>
        </span>
        <span className="font-caption-heading text-gray-9">
          {done ? '풀었어요' : '풀기'}
        </span>
      </Link>
    </li>
  );
};

/** 시안 review.html:180~186 `.req` 의 "58일 프로그램 필수 · 새로 풀 문제"(왼쪽 검은 띠 상자, 1024 이상 세 칸): 오늘 일차의 새로 풀 문제를 풀이 화면으로 잇는다. 58일 학생이 아니거나 오늘 문제가 없으면 그리지 않는다. */
export const ReviewProgramRequired = () => {
  const loadProgram = useCallback(() => slice3Repository.programOrNull(), []);
  const loadDays = useCallback(() => slice3Repository.programDays(), []);
  const program = useSlice3Resource(loadProgram);
  const days = useSlice3Resource(loadDays);
  const today = (days.data ?? []).find(
    (day) => day.dayNo === (program.data?.currentDay ?? 0)
  );
  const rows = challengeAssignments(today);
  if (program.error || days.error || rows.length === 0) return null;
  const done = rows.filter((row) => row.status === 'DONE').length;
  return (
    <section
      aria-label="58일 프로그램 필수"
      data-testid="review-program-required"
      className="gap-content-gap border-gray-12 border-line-line1 rounded-card p-card-pad flex flex-col border border-l-4 bg-white"
    >
      <div className="gap-content-gap flex flex-wrap items-baseline">
        <span className="font-caption-heading rounded-button bg-gray-12 px-2 py-1 text-white">
          58일 프로그램 필수
        </span>
        <h2 className="font-body1-heading text-text-main">새로 풀 문제</h2>
        <small className="font-caption-normal text-gray-9">
          {today?.dayNo}일차 과제 · 다 풀면 58일 진행에 반영
        </small>
        <span className="font-body2-heading ml-auto tabular-nums">
          <b>{done}</b> / {rows.length}
        </span>
      </div>
      <ul className="gap-content-gap shell:grid-cols-3 grid grid-cols-1">
        {rows.map((row) => (
          <RequiredRow
            key={row.assignmentKey}
            challengeId={row.challengeId as number}
            done={row.status === 'DONE'}
          />
        ))}
      </ul>
    </section>
  );
};
