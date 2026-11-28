import type {
  KeywordExtraction,
  KeywordMap,
  KeywordMapKeyword,
  RelatedKeyword,
  ReplacePageKeywordsInput,
  RetryKeywordExtractionInput,
} from '@/entities/keyword-map/types';
import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import axios from 'axios';

import { dto } from './keyword-map.dto';

const getGraph = async (): Promise<KeywordMap> => {
  const response = await api.private.get('/student/keyword-map');
  return unwrapEnvelope(response, dto.graph);
};

const renameKeyword = async (
  keywordId: number,
  name: string
): Promise<KeywordMapKeyword> => {
  const response = await api.private.patch(
    `/student/keyword-map/keywords/${keywordId}`,
    { name }
  );
  return unwrapEnvelope(response, dto.keyword);
};

const deleteKeyword = async (keywordId: number): Promise<void> => {
  await api.private.delete(`/student/keyword-map/keywords/${keywordId}`);
};

const markNewKeywordsSeen = async (): Promise<void> => {
  await api.private.post('/student/keyword-map/seen');
};

const replacePageKeywords = async (
  input: ReplacePageKeywordsInput
): Promise<KeywordMap> => {
  const response = await api.private.put(
    `/student/keyword-map/notes/${input.pageId}/keywords`,
    {
      versionId: input.versionId,
      basisRunId: input.basisRunId,
      expectedRevision: input.expectedRevision,
      keywords: input.keywords,
    }
  );
  return unwrapEnvelope(response, dto.graph);
};

const retryExtraction = async (
  input: RetryKeywordExtractionInput
): Promise<KeywordExtraction> => {
  const response = await api.private.post(
    `/student/keyword-map/notes/${input.pageId}/extractions`,
    { versionId: input.versionId, reason: input.reason }
  );
  return unwrapEnvelope(response, dto.extraction);
};

const getExtraction = async (runId: number): Promise<KeywordExtraction> => {
  const response = await api.private.get(
    `/student/keyword-map/extractions/${runId}`
  );
  return unwrapEnvelope(response, dto.extraction);
};

const getLatestExtraction = async (
  pageId: number,
  versionId?: number
): Promise<KeywordExtraction> => {
  const response = await api.private.get(
    `/student/keyword-map/notes/${pageId}/extractions/latest`,
    versionId === undefined ? undefined : { params: { versionId } }
  );
  return unwrapEnvelope(response, dto.extraction);
};

type KeywordMapErrorPayload = {
  code?: string;
  errorCode?: string;
  data?: { code?: string; errorCode?: string };
};

export const keywordMapErrorCode = (error: unknown): string => {
  if (!axios.isAxiosError(error)) return '';
  const payload = error.response?.data as KeywordMapErrorPayload | undefined;
  return (
    payload?.code ??
    payload?.errorCode ??
    payload?.data?.code ??
    payload?.data?.errorCode ??
    ''
  );
};

export const keywordMapErrorStatus = (error: unknown): number | undefined =>
  axios.isAxiosError(error) ? error.response?.status : undefined;

export const isKeywordCorrectionConflict = (error: unknown): boolean =>
  keywordMapErrorStatus(error) === 409;

const getRelatedKeywords = async (
  pageId: number
): Promise<RelatedKeyword[]> => {
  const response = await api.private.get(
    `/student/keyword-map/notes/${pageId}/related`
  );
  return unwrapEnvelope(response, dto.relatedKeywords);
};

export const repository = {
  getGraph,
  renameKeyword,
  deleteKeyword,
  markNewKeywordsSeen,
  replacePageKeywords,
  retryExtraction,
  getExtraction,
  getLatestExtraction,
  getRelatedKeywords,
};
