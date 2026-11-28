'use client';

import { keywordMapKeys, repository } from '@/entities/keyword-map';
import type {
  ReplacePageKeywordsInput,
  RetryKeywordExtractionInput,
} from '@/entities/keyword-map';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const useKeywordMapQuery = (enabled = true) =>
  useQuery({
    queryKey: keywordMapKeys.graph(),
    queryFn: repository.getGraph,
    enabled,
  });

export const useKeywordMapMutations = () => {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: keywordMapKeys.all });

  return {
    rename: useMutation({
      mutationFn: ({ keywordId, name }: { keywordId: number; name: string }) =>
        repository.renameKeyword(keywordId, name),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: repository.deleteKeyword,
      onSuccess: invalidate,
    }),
    markSeen: useMutation({ mutationFn: repository.markNewKeywordsSeen }),
  };
};

export const useRelatedKeywordsQuery = (pageId: number) =>
  useQuery({
    queryKey: keywordMapKeys.related(pageId),
    queryFn: () => repository.getRelatedKeywords(pageId),
    enabled: pageId > 0,
  });

export const useKeywordExtractionQuery = (runId?: number) =>
  useQuery({
    queryKey: keywordMapKeys.extraction(runId ?? 0),
    queryFn: () => repository.getExtraction(runId!),
    enabled: Boolean(runId && runId > 0),
  });

export const useLatestKeywordExtractionQuery = (
  pageId: number,
  versionId?: number,
  enabled = true
) =>
  useQuery({
    queryKey: keywordMapKeys.latestExtraction(pageId, versionId),
    queryFn: () => repository.getLatestExtraction(pageId, versionId),
    enabled: enabled && pageId > 0,
    retry: false,
  });

export const useKeywordExtractionMutations = () => {
  const queryClient = useQueryClient();

  return {
    retry: useMutation({
      mutationFn: (input: RetryKeywordExtractionInput) =>
        repository.retryExtraction(input),
      onSuccess: (run) => {
        queryClient.setQueryData(keywordMapKeys.extraction(run.runId), run);
      },
    }),
    correct: useMutation({
      mutationFn: (input: ReplacePageKeywordsInput) =>
        repository.replacePageKeywords(input),
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: keywordMapKeys.all });
      },
    }),
  };
};
