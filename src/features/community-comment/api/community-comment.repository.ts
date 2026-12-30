import { repository as socialRepository } from '@/entities/social/infrastructure';
import { api } from '@/shared/api';
import { toPublicTeacherName } from '@/shared/constants/teacher-brand';
import { unwrapEnvelope } from '@/shared/lib/api-utils';

import {
  type CreateCommunityCommentRequest,
  type UpdateCommunityCommentRequest,
  communityCommentDto,
} from '../model/community-comment.dto';

const path = (publicNoteId: number) =>
  `/mvp-h/public/notes/${publicNoteId}/comments`;

const list = async (publicNoteId: number) => {
  const response = await api.public.get(path(publicNoteId));
  const thread = unwrapEnvelope(response, communityCommentDto.thread);
  return {
    ...thread,
    comments: thread.comments.map((item) => ({
      ...item,
      authorNickname: toPublicTeacherName(item.authorNickname),
    })),
  };
};

const create = async (
  publicNoteId: number,
  request: CreateCommunityCommentRequest
) => {
  const body = communityCommentDto.createRequest.parse(request);
  const response = await api.private.post(path(publicNoteId), body);
  return unwrapEnvelope(response, communityCommentDto.comment);
};

const remove = async (publicNoteId: number, commentId: number) => {
  await api.private.delete(`${path(publicNoteId)}/${commentId}`);
};

const update = async (
  publicNoteId: number,
  commentId: number,
  request: UpdateCommunityCommentRequest
) => {
  const body = communityCommentDto.updateRequest.parse(request);
  const response = await api.private.patch(
    `${path(publicNoteId)}/${commentId}`,
    body
  );
  return unwrapEnvelope(response, communityCommentDto.comment);
};

const setVisibility = async (
  publicNoteId: number,
  commentId: number,
  hidden: boolean
) => {
  const body = communityCommentDto.ownerVisibilityRequest.parse({ hidden });
  await api.private.patch(
    `${path(publicNoteId)}/${commentId}/visibility`,
    body
  );
};

const setCommentsEnabled = async (publicNoteId: number, enabled: boolean) => {
  const body = communityCommentDto.commentSettingsRequest.parse({ enabled });
  const response = await api.private.patch(
    `/mvp-h/public/notes/${publicNoteId}/comment-settings`,
    body
  );
  return unwrapEnvelope(response, communityCommentDto.commentSettingsResponse);
};

const reportComment = async (commentId: number) => {
  await api.private.post(
    `/common/public-content/COMMENT/${commentId}/reports`,
    { reason: 'INAPPROPRIATE' }
  );
};

const blockCommentAuthor = async (memberId: number) => {
  await socialRepository.blockFriend(memberId);
};

export const communityCommentRepository = {
  list,
  create,
  update,
  remove,
  setVisibility,
  setCommentsEnabled,
  reportComment,
  blockCommentAuthor,
};
