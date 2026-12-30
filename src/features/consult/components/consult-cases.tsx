'use client';

import Link from 'next/link';

import {
  ConsultationCaseListItem,
  consultationCaseKeys,
  repository,
} from '@/entities/consultation-lead';
import { PUBLIC, TEACHER } from '@/shared/constants';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, MessageSquareText } from 'lucide-react';

import { CONSULT_TOPICS } from '../schema/schema';

const TOPICS: readonly string[] = CONSULT_TOPICS;

/** 고민 종류 칩 값만 보인다. 옛 접수가 분류 칸에 남긴 유입 경로 값(home_consult_cta 등)은 숨긴다. */
const topicOf = (category: string) =>
  TOPICS.includes(category) ? category : '수학 공부 고민';

export function ConsultCaseRows({
  cases,
}: {
  cases: readonly ConsultationCaseListItem[];
}) {
  return (
    <ul className="border-line-line1 rounded-card divide-line-line1 flex flex-col divide-y border bg-white">
      {cases.map((c) => (
        <li key={c.caseId}>
          <Link
            href={PUBLIC.CONSULT.CASE_DETAIL(c.caseId)}
            className="hover:bg-gray-1 min-h-touch-min px-card-pad py-block-gap gap-column-gap flex items-center justify-between"
          >
            <span className="flex min-w-0 flex-col">
              <b className="font-body1-heading line-clamp-1">{c.question}</b>
              <span className="font-caption-normal text-text-sub2">
                {topicOf(c.category)} · 답변 공개 · 도움이 됐어요 {c.likeCount}{' '}
                · 댓글 {c.commentCount}
              </span>
            </span>
            <ChevronRight
              className="text-gray-7 size-5 shrink-0"
              aria-hidden
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * 먼저 올라온 고민과 답 — 시안 pub.worry 오른쪽 열(1440) / 아래(390), pub.worry.ans 의 '다른 고민과 답'.
 * 이 모듈은 SAMPLE_ALLOWED가 아니다. 0건이어도 지어낸 글로 채우지 않는다
 * ("동의받은 답변만 공개"라는 약속이 거짓이 되므로). 오류가 나도 접수 폼은 이 컴포넌트와 무관하게 살아 있다.
 */
export function ConsultCases({
  title = '먼저 올라온 고민과 답',
  excludeId,
  limit = 4,
}: {
  title?: string;
  excludeId?: number;
  limit?: number;
}) {
  const { data, isLoading, isError } = useQuery({
    queryKey: consultationCaseKeys.list(0, 10),
    queryFn: () => repository.getCaseList({ page: 0, size: 10 }),
    staleTime: 5 * 60 * 1000,
  });

  const cases = (isError ? undefined : data?.content)
    ?.filter((c) => c.caseId !== excludeId)
    .slice(0, limit);

  return (
    <section
      className="gap-content-gap flex flex-col"
      aria-label={title}
      data-testid="consult-cases"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-headline2-heading flex items-center gap-2">
          <MessageSquareText
            className="size-5"
            aria-hidden
          />
          {title}
        </h2>
        {cases && (
          <span className="font-caption-normal text-text-sub2">
            {cases.length}건
          </span>
        )}
      </div>
      {isLoading ? (
        <div className="border-line-line1 rounded-card h-55 animate-pulse border bg-white" />
      ) : !cases || cases.length === 0 ? (
        <div className="border-line-line1 rounded-card flex flex-col items-center gap-2 border border-dashed bg-white px-8 py-10 text-center">
          <p className="font-body1-heading">
            {isError
              ? '사례를 불러오지 못했어요'
              : '아직 올라온 답이 없어요. 지어낸 글로 채우지 않아요'}
          </p>
          <p className="font-body2-normal text-text-sub2">
            첫 고민을 남겨 주세요. {TEACHER.honorific}이 직접 확인합니다.
          </p>
        </div>
      ) : (
        <ConsultCaseRows cases={cases} />
      )}
    </section>
  );
}
