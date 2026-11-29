import { z } from 'zod';

const comment = z.object({
  id: z.number().int().positive(),
  publicNoteId: z.number().int().positive(),
  parentCommentId: z.number().int().positive().nullable(),
  authorNickname: z.string().nullable(),
  authorRole: z.enum(['STUDENT', 'TEACHER', 'OPERATOR']).nullable(),
  content: z.string(),
  createdAt: z.string().min(1),
  updatedAt: z.string().nullable(),
  deleted: z.boolean(),
  canEdit: z.boolean(),
  canDelete: z.boolean(),
  canHide: z.boolean(),
  hiddenByOwner: z.boolean().nullable(),
  mine: z.boolean(),
  safetyTarget: z
    .object({
      reportKind: z.literal('COMMENT'),
      reportTargetId: z.number().int().positive(),
      blockTargetMemberId: z.number().int().positive(),
    })
    .nullable(),
});

const thread = z.object({
  publicNoteId: z.number().int().positive(),
  commentsEnabled: z.boolean(),
  canManageComments: z.boolean(),
  canWrite: z.boolean(),
  comments: z.array(comment),
});

const createRequest = z.object({
  content: z.string().trim().min(1).max(500),
  parentCommentId: z.number().int().positive().nullable(),
});

const updateRequest = z.object({
  content: z.string().trim().min(1).max(500),
});

const ownerVisibilityRequest = z.object({ hidden: z.boolean() });
const commentSettingsRequest = z.object({ enabled: z.boolean() });
const commentSettingsResponse = z.object({
  publicNoteId: z.number().int().positive(),
  commentsEnabled: z.boolean(),
});

export const communityCommentDto = {
  comment,
  thread,
  createRequest,
  updateRequest,
  ownerVisibilityRequest,
  commentSettingsRequest,
  commentSettingsResponse,
};

export type CommunityComment = z.infer<typeof comment>;
export type CommunityCommentThread = z.infer<typeof thread>;
export type CreateCommunityCommentRequest = z.infer<typeof createRequest>;
export type UpdateCommunityCommentRequest = z.infer<typeof updateRequest>;
