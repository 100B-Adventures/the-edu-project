import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { z } from 'zod';

import type { ConceptNoteComment } from '../types';
import { dto } from './concept-note-comment.dto';

const path = (pageId: number, versionId: number) =>
  `/student/unit-notes/pages/${pageId}/versions/${versionId}/ai-comment`;

const get = async (
  pageId: number,
  versionId: number
): Promise<ConceptNoteComment> => {
  const response = await api.private.get(path(pageId, versionId));
  return unwrapEnvelope(response, dto.comment);
};

const generate = async (
  pageId: number,
  versionId: number
): Promise<ConceptNoteComment> => {
  const response = await api.private.post(path(pageId, versionId));
  return unwrapEnvelope(response, dto.comment);
};

const AI_CONSENT_TYPE = 'AI_OVERSEAS_TRANSFER';
const consentDto = z.object({ granted: z.boolean() });

const getAiConsent = async () => {
  const response = await api.private.get(
    `/student/consents/${AI_CONSENT_TYPE}`
  );
  return unwrapEnvelope(response, consentDto);
};

const setAiConsent = async (granted: boolean) => {
  const response = await api.private.post('/student/consents', {
    consentType: AI_CONSENT_TYPE,
    granted,
  });
  return unwrapEnvelope(response, consentDto);
};

export const conceptNoteCommentRepository = {
  get,
  generate,
  getAiConsent,
  setAiConsent,
};
