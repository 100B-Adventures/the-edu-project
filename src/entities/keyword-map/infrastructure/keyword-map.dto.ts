import { z } from 'zod';

const IdSchema = z.union([z.number(), z.string()]).transform(Number);

const NoteReferenceSchema = z.object({
  pageId: IdSchema,
  nodeId: IdSchema,
  pagePosition: z.number(),
  noteTitle: z.string(),
});

const KeywordSchema = z.object({
  id: IdSchema,
  name: z.string(),
  occurrenceCount: z.number(),
  noteCount: z.number(),
  newKeyword: z.boolean(),
  notes: z.array(NoteReferenceSchema),
});

const ConnectionSchema = z.object({
  sourceId: IdSchema,
  targetId: IdSchema,
  weight: z.number(),
});

const GraphSchema = z.object({
  mode: z.enum(['LIST', 'GRAPH']),
  keywords: z.array(KeywordSchema),
  connections: z.array(ConnectionSchema),
});

const RelatedKeywordSchema = z.object({
  id: IdSchema,
  name: z.string(),
  weight: z.number(),
});

const ExtractionStatusSchema = z.enum([
  'PENDING',
  'SUCCEEDED',
  'FAILED',
  'SKIPPED_CONSENT',
  'SKIPPED_BUDGET',
  'SKIPPED_RATE_LIMIT',
]);

const CorrectionCandidateSchema = z.object({
  canonicalKey: z.string(),
  name: z.string(),
  state: z.enum(['PENDING_USER_CONFIRMATION', 'ACTIVE', 'SUPPRESSED']),
});

const ExtractionSchema = z.object({
  runId: IdSchema,
  pageId: IdSchema,
  versionId: IdSchema.nullable(),
  status: ExtractionStatusSchema,
  errorCode: z.string().nullable(),
  keywordCount: z.number().int().nonnegative(),
  correctionRevision: z.number().int().nonnegative(),
  keywords: z.array(CorrectionCandidateSchema),
});

export const dto = {
  graph: GraphSchema,
  keyword: KeywordSchema,
  relatedKeywords: z.array(RelatedKeywordSchema),
  extraction: ExtractionSchema,
};
