import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';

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

export const conceptNoteCommentRepository = { get, generate };
