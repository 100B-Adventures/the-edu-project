export type KeywordMapMode = 'LIST' | 'GRAPH';

export type KeywordMapNoteReference = {
  pageId: number;
  nodeId: number;
  pagePosition: number;
  noteTitle: string;
};

export type KeywordMapKeyword = {
  id: number;
  name: string;
  occurrenceCount: number;
  noteCount: number;
  newKeyword: boolean;
  notes: KeywordMapNoteReference[];
};

export type KeywordMapConnection = {
  sourceId: number;
  targetId: number;
  weight: number;
};

export type KeywordMap = {
  mode: KeywordMapMode;
  keywords: KeywordMapKeyword[];
  connections: KeywordMapConnection[];
};

export type RelatedKeyword = {
  id: number;
  name: string;
  weight: number;
};

export type KeywordExtractionStatus =
  | 'PENDING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'SKIPPED_CONSENT'
  | 'SKIPPED_BUDGET'
  | 'SKIPPED_RATE_LIMIT';

export type KeywordExtractionErrorCode =
  | 'INPUT_NOT_MATERIALIZED'
  | 'PROVIDER_CREDIT_EXHAUSTED'
  | 'FAILED_PROVIDER'
  | string;

export type KeywordExtraction = {
  runId: number;
  pageId: number;
  versionId: number | null;
  status: KeywordExtractionStatus;
  errorCode: KeywordExtractionErrorCode | null;
  keywordCount: number;
  correctionRevision: number;
  keywords: KeywordCorrectionCandidate[];
};

export type RetryKeywordExtractionInput = {
  pageId: number;
  versionId?: number;
  reason: 'USER_RETRY';
};

export type KeywordCorrection = {
  canonicalKey: string;
  name: string;
};

export type KeywordConfirmationState =
  | 'PENDING_USER_CONFIRMATION'
  | 'ACTIVE'
  | 'SUPPRESSED';

export type KeywordCorrectionCandidate = KeywordCorrection & {
  state: KeywordConfirmationState;
};

export type ReplacePageKeywordsInput = {
  pageId: number;
  versionId?: number;
  basisRunId: number;
  expectedRevision: number;
  keywords: KeywordCorrection[];
};
