'use client';

import { useEffect, useState } from 'react';

import {
  type KeywordCorrectionCandidate,
  isKeywordCorrectionConflict,
  keywordMapErrorCode,
  keywordMapErrorStatus,
} from '@/entities/keyword-map';
import { AiConsentPrompt, useAiConsent } from '@/features/concept-note-comment';
import { Button, Input } from '@/shared/components/ui';

import {
  useKeywordExtractionMutations,
  useKeywordExtractionQuery,
  useLatestKeywordExtractionQuery,
} from '../hooks/use-keyword-map';

type KeywordExtractionPanelProps = {
  pageId: number;
  versionId?: number;
  initialRunId?: number;
  /** 확인을 기다리는 후보가 있는지 지도 자리에 알린다. */
  onPendingChange?: (pending: boolean) => void;
};

const statusMessage = (status?: string, errorCode?: string | null) => {
  if (!status) return '아직 추출 실행이 없어요.';
  if (status === 'PENDING') {
    return '노트 이미지에서 개념 후보를 찾고 있어요.';
  }
  if (status === 'SUCCEEDED') {
    return '개념 후보를 찾았어요. 확인하기 전에는 확정 지도에 넣지 않아요.';
  }
  if (status === 'SKIPPED_CONSENT') {
    return 'AI 처리 동의가 없어 노트는 저장하고 개념 추출만 건너뛰었어요.';
  }
  if (status === 'SKIPPED_BUDGET') {
    return '이번 달 AI 예산 한도 때문에 개념 추출을 건너뛰었어요.';
  }
  if (status === 'SKIPPED_RATE_LIMIT') {
    return '요청이 몰려 개념 추출을 건너뛰었어요. 잠시 뒤 직접 다시 시도해 주세요.';
  }
  if (errorCode === 'INPUT_NOT_MATERIALIZED') {
    return '이 노트의 실제 이미지가 아직 준비되지 않아 추출하지 못했어요.';
  }
  return '개념 추출에 실패했어요. 저장된 노트와 기존 지도는 그대로예요.';
};

const requestErrorMessage = (error: unknown) => {
  const code = keywordMapErrorCode(error);
  const status = keywordMapErrorStatus(error);

  if (status === 401 || status === 403) {
    return '이 노트의 개념 후보를 확인할 권한이 없어요.';
  }
  if (code === 'KEYWORD_MAP_NOTE_NOT_FOUND') {
    return '저장한 내용을 찾을 수 없어요. 이 노트를 다시 열어 가장 최근에 저장한 내용을 골라 주세요.';
  }
  if (code === 'KEYWORD_MAP_EXTRACTION_NOT_FOUND') {
    return '이 노트에서 확인할 개념 후보가 아직 없어요.';
  }
  return '개념 후보를 불러오지 못했어요. 저장된 노트와 기존 지도는 그대로예요.';
};

export const KeywordExtractionPanel = ({
  pageId,
  versionId,
  initialRunId,
  onPendingChange,
}: KeywordExtractionPanelProps) => {
  const [runId, setRunId] = useState(initialRunId);
  const [keywords, setKeywords] = useState<KeywordCorrectionCandidate[]>([]);
  const extraction = useKeywordExtractionQuery(runId);
  const latestExtraction = useLatestKeywordExtractionQuery(
    pageId,
    versionId,
    !runId
  );
  const mutations = useKeywordExtractionMutations();

  useEffect(() => setRunId(initialRunId), [initialRunId]);

  const run = extraction.data ?? latestExtraction.data ?? mutations.retry.data;
  const sourceQuery = runId ? extraction : latestExtraction;
  const queryCode = keywordMapErrorCode(sourceQuery.error);
  const canRequestExtraction =
    sourceQuery.isError && queryCode === 'KEYWORD_MAP_EXTRACTION_NOT_FOUND';

  useEffect(() => setKeywords(run?.keywords ?? []), [run]);

  const hasPending =
    run?.status === 'SUCCEEDED' &&
    run.keywords.some((item) => item.state === 'PENDING_USER_CONFIRMATION');
  useEffect(() => onPendingChange?.(hasPending), [hasPending, onPendingChange]);

  const canCorrect = run?.status === 'SUCCEEDED' && run.keywords.length > 0;
  // 다시 찾을 수 있는 상태에서만 동의를 본다. 꺼진 채 누르면 또 건너뛰므로 켠 뒤에만 단추를 낸다.
  const retryable =
    !run || run.status === 'FAILED' || run.status === 'SKIPPED_CONSENT';
  const consent = useAiConsent(retryable);

  /** 개념 찾기 요청 단추. 추출이 없는 판과 다시 찾는 판이 같은 동의 확인을 거친다. */
  const requestGate = (label: string) => {
    if (consent.data?.granted === false) return <AiConsentPrompt />;
    if (consent.data?.granted)
      return (
        <Button
          variant="outlined"
          disabled={mutations.retry.isPending}
          onClick={() =>
            mutations.retry.mutate(
              { pageId, versionId, reason: 'USER_RETRY' },
              { onSuccess: (nextRun) => setRunId(nextRun.runId) }
            )
          }
        >
          {label}
        </Button>
      );
    if (!consent.isError) return null;
    return (
      <>
        <p
          role="alert"
          className="font-body2-normal text-text-main"
        >
          AI 코멘트 설정을 확인하지 못했어요
        </p>
        <Button
          variant="outlined"
          onClick={() => void consent.refetch()}
        >
          다시 불러오기
        </Button>
      </>
    );
  };

  if (sourceQuery.isPending && !run) {
    return (
      <section
        aria-live="polite"
        className="border-line-line1 rounded-card p-card-pad font-body2-normal text-gray-9 border bg-white"
      >
        개념 후보를 불러오고 있어요.
      </section>
    );
  }

  if (sourceQuery.isError && !run) {
    return (
      <section className="border-line-line1 rounded-card gap-content-gap p-card-pad flex flex-col items-start border bg-white">
        <p
          role="alert"
          className="font-body2-normal text-text-main"
        >
          {requestErrorMessage(sourceQuery.error)}
        </p>
        {canRequestExtraction ? (
          requestGate(
            mutations.retry.isPending ? '개념 찾는 중' : '이 노트에서 개념 찾기'
          )
        ) : (
          <Button
            variant="outlined"
            disabled={sourceQuery.isFetching}
            onClick={() => void sourceQuery.refetch()}
          >
            다시 불러오기
          </Button>
        )}
        {mutations.retry.isError && (
          <p
            role="alert"
            className="font-body2-normal text-system-warning"
          >
            {requestErrorMessage(mutations.retry.error)}
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="border-line-line1 rounded-card gap-content-gap p-card-pad flex flex-col border bg-white">
      <div>
        <h2 className="font-headline2-heading text-text-main">
          노트 개념 추출
        </h2>
        <p
          className="font-body2-normal text-gray-9 mt-inline-gap"
          aria-live="polite"
        >
          {statusMessage(run?.status, run?.errorCode)}
        </p>
      </div>

      {run && (
        <p className="font-caption-normal text-gray-8">
          후보 {run.keywordCount}개
        </p>
      )}

      {retryable &&
        requestGate(
          mutations.retry.isPending ? '다시 찾는 중' : '개념 다시 찾기'
        )}

      {run?.status === 'PENDING' && (
        <Button
          variant="outlined"
          disabled={extraction.isFetching || latestExtraction.isFetching}
          onClick={() =>
            void (runId ? extraction.refetch() : latestExtraction.refetch())
          }
        >
          상태 새로 확인
        </Button>
      )}

      {canCorrect && (
        <div className="gap-content-gap flex flex-col">
          <p className="font-body2-heading text-text-main">AI 제안 확인 대기</p>
          {keywords.map((keyword, index) => (
            <div
              key={keyword.canonicalKey}
              className="gap-inline-gap flex items-center"
            >
              <Input
                aria-label={`${keyword.name} 개념 이름`}
                maxLength={80}
                value={keyword.name}
                onChange={(event) =>
                  setKeywords((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index
                        ? { ...item, name: event.target.value }
                        : item
                    )
                  )
                }
              />
              <Button
                variant="ghost"
                onClick={() =>
                  setKeywords((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index)
                  )
                }
              >
                숨기기
              </Button>
            </div>
          ))}
          <Button
            disabled={mutations.correct.isPending}
            onClick={() =>
              mutations.correct.mutate({
                pageId,
                versionId,
                basisRunId: run.runId,
                expectedRevision: run.correctionRevision,
                keywords: keywords
                  .map(({ canonicalKey, name }) => ({
                    canonicalKey,
                    name: name.trim(),
                  }))
                  .filter((keyword) => keyword.name.length > 0),
              })
            }
          >
            {keywords.length === 0 ? '모두 숨김 저장' : '확인한 개념 저장'}
          </Button>
        </div>
      )}

      {mutations.correct.isError && (
        <p
          role="alert"
          className="font-body2-normal text-system-warning"
        >
          {isKeywordCorrectionConflict(mutations.correct.error)
            ? '다른 변경이 먼저 저장됐어요. 최신 상태를 다시 불러와 확인해 주세요.'
            : requestErrorMessage(mutations.correct.error)}
        </p>
      )}
      {mutations.retry.isError && run && (
        <p
          role="alert"
          className="font-body2-normal text-system-warning"
        >
          {requestErrorMessage(mutations.retry.error)}
        </p>
      )}
    </section>
  );
};
