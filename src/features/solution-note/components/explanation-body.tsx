'use client';

import { Skeleton } from '@/shared/components/loading';
import { EdgeCard } from '@/shared/components/ui/edge-card';
import { getApiError } from '@/shared/lib';

import type { useSolutionExplanationQuery } from '../hooks/use-solution-note';

const IMAGE_MARKDOWN = /!\[([^\]]*)\]\(([^)\s]+)\)/g;

/** 해설 원문의 마크다운 이미지(![설명](주소))는 그림으로, 나머지는 글로 그린다. */
export const ExplanationText = ({ text }: { text: string }) => {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(IMAGE_MARKDOWN)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    // 그림 주소는 http(s) 나 사이트 안 경로만 그린다. 그 밖의 스킴은 글자 그대로 둔다(N-10).
    if (!/^(https?:\/\/|\/(?!\/))/i.test(match[2] ?? '')) {
      parts.push(match[0]);
      last = index + match[0].length;
      continue;
    }
    parts.push(
      // eslint-disable-next-line @next/next/no-img-element -- 해설 이미지는 크기를 알 수 없는 외부 주소
      <img
        key={`${index}-${match[2]}`}
        src={match[2]}
        alt={match[1] || '해설 그림'}
        className="my-2 h-auto max-w-full"
      />
    );
    last = index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
};

export const ExplanationBody = ({
  explanationQuery,
}: {
  explanationQuery: ReturnType<typeof useSolutionExplanationQuery>;
}) => (
  <div
    aria-label="해설"
    role="region"
    className="flex min-w-0 flex-col gap-3"
    data-testid="explanation-body"
  >
    {explanationQuery.isPending && <Skeleton.Block className="h-40 w-full" />}
    {explanationQuery.isError &&
      getApiError(explanationQuery.error)?.code === 'SOLUTION_NOT_AVAILABLE' && (
        <p
          data-testid="explanation-none"
          className="font-body1-normal text-text-sub1"
        >
          해설이 아직 없어요. 낸 풀이는 그대로 저장됐어요.
        </p>
      )}
    {explanationQuery.isError &&
      getApiError(explanationQuery.error)?.code !== 'SOLUTION_NOT_AVAILABLE' && (
      <EdgeCard
        testId="explanation-error"
        title="해설을 불러오지 못했어요"
        sub="낸 풀이는 그대로 저장됐고 왼쪽에 보여요"
        onRetry={() => void explanationQuery.refetch()}
      />
    )}
    {explanationQuery.data?.steps.map((step) => (
      <article
        key={step.no}
        data-testid="explanation-step"
        className="border-line-line1 rounded-card p-card-pad border"
      >
        <h3 className="font-body1-heading text-text-main">
          {step.no}. {step.tag ?? ''}
        </h3>
        <p className="font-body1-normal text-text-main mt-1 whitespace-pre-wrap">
          <ExplanationText text={step.text} />
        </p>
      </article>
    ))}
    {explanationQuery.data &&
      explanationQuery.data.steps.length === 0 &&
      explanationQuery.data.fullText && (
        <p className="font-body1-normal text-text-main whitespace-pre-wrap">
          <ExplanationText text={explanationQuery.data.fullText} />
        </p>
      )}
  </div>
);
