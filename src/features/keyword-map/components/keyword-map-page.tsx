'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { keywordMapErrorStatus } from '@/entities/keyword-map';
import { Button } from '@/shared/components/ui';

import {
  useKeywordMapMutations,
  useKeywordMapQuery,
} from '../hooks/use-keyword-map';
import { KeywordExtractionPanel } from './keyword-extraction-panel';
import { KeywordMapView } from './keyword-map-view';

const positiveIntegerParam = (
  params: { get: (key: string) => string | null },
  key: string
) => {
  const raw = params.get(key);
  if (raw === null) return { value: undefined, invalid: false };
  if (!/^\d+$/.test(raw)) return { value: undefined, invalid: true };
  const value = Number(raw);
  return {
    value: Number.isSafeInteger(value) && value > 0 ? value : undefined,
    invalid: !Number.isSafeInteger(value) || value <= 0,
  };
};

export const KeywordMapPage = () => {
  const searchParams = useSearchParams();
  const centeredKeyword = positiveIntegerParam(searchParams, 'keyword');
  const page = positiveIntegerParam(searchParams, 'pageId');
  const version = positiveIntegerParam(searchParams, 'versionId');
  const extractionRun = positiveIntegerParam(searchParams, 'runId');
  const invalidQuery =
    centeredKeyword.invalid ||
    page.invalid ||
    version.invalid ||
    extractionRun.invalid ||
    (!page.value && version.value) ||
    (!page.value && extractionRun.value);
  const centeredKeywordId = centeredKeyword.value;
  const pageId = page.value;
  const versionId = version.value;
  const runId = extractionRun.value;
  const query = useKeywordMapQuery(!invalidQuery);
  const mutations = useKeywordMapMutations();
  const markedSeen = useRef(false);
  const [hasPending, setHasPending] = useState(false);

  useEffect(() => {
    if (
      !invalidQuery &&
      !markedSeen.current &&
      query.data?.keywords.some((keyword) => keyword.newKeyword)
    ) {
      markedSeen.current = true;
      mutations.markSeen.mutate();
    }
  }, [invalidQuery, mutations.markSeen, query.data]);

  if (invalidQuery) {
    return (
      <section
        role="alert"
        className="border-system-warning rounded-card gap-content-gap p-card-pad flex flex-col items-start border bg-white"
      >
        <h2 className="font-headline2-heading text-text-main">
          노트 주소를 확인해 주세요
        </h2>
        <p className="font-body2-normal text-gray-9">
          노트에서 개념 지도를 다시 열면 고른 노트를 정확히 불러올 수 있어요.
        </p>
        <Button
          asChild
          variant="outlined"
        >
          <Link href="/learning/keyword-map">전체 개념 지도 보기</Link>
        </Button>
      </section>
    );
  }

  if (query.isPending) {
    return (
      <div
        className="border-line-line1 rounded-card min-h-empty border bg-white"
        aria-label="키워드 지도 불러오는 중"
      />
    );
  }

  if (query.isError || !query.data) {
    const forbidden =
      keywordMapErrorStatus(query.error) === 401 ||
      keywordMapErrorStatus(query.error) === 403;
    return (
      <section
        role="alert"
        className="border-system-warning rounded-card gap-content-gap p-card-pad flex flex-col items-start border bg-white"
      >
        <h2 className="font-headline2-heading text-text-main">
          {forbidden
            ? '개념 지도를 볼 권한이 없어요'
            : '개념 지도를 불러오지 못했어요'}
        </h2>
        <p className="font-body2-normal text-gray-9">
          {forbidden
            ? '학생 계정으로 내 학습을 연 뒤 다시 시도해 주세요.'
            : '저장된 키워드는 그대로 있어요. 잠시 뒤 다시 불러와 주세요.'}
        </p>
        <Button
          variant="outlined"
          onClick={() => void query.refetch()}
        >
          다시 불러오기
        </Button>
      </section>
    );
  }

  return (
    <div className="gap-content-gap flex min-w-0 flex-col">
      {pageId && (
        <KeywordExtractionPanel
          pageId={pageId}
          versionId={versionId}
          initialRunId={runId}
          onPendingChange={setHasPending}
        />
      )}
      {(mutations.rename.isError || mutations.remove.isError) && (
        <p
          role="alert"
          className="border-system-warning rounded-card p-card-pad font-body2-normal text-text-main border bg-white"
        >
          키워드를 바꾸지 못했어요. 저장된 내용은 그대로예요. 다시 시도해
          주세요.
        </p>
      )}
      <KeywordMapView
        map={query.data}
        centeredKeywordId={centeredKeywordId}
        hasPendingSuggestions={Boolean(pageId) && hasPending}
        mutationPending={
          mutations.rename.isPending || mutations.remove.isPending
        }
        onRename={(keywordId, name) =>
          mutations.rename.mutate({ keywordId, name })
        }
        onDelete={(keywordId) => mutations.remove.mutate(keywordId)}
      />
    </div>
  );
};
