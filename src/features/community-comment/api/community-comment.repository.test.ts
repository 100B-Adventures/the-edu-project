import { repository as socialRepository } from '@/entities/social/infrastructure';
import { api } from '@/shared/api';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { communityCommentRepository } from './community-comment.repository';

vi.mock('@/shared/api', () => ({
  api: {
    public: { get: vi.fn() },
    private: { post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  },
}));

vi.mock('@/entities/social/infrastructure', () => ({
  repository: { blockFriend: vi.fn() },
}));

const publicApi = api.public as unknown as { get: ReturnType<typeof vi.fn> };
const privateApi = api.private as unknown as {
  post: ReturnType<typeof vi.fn>;
  patch: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
};
const socialApi = socialRepository as unknown as {
  blockFriend: ReturnType<typeof vi.fn>;
};

const response = {
  id: 21,
  publicNoteId: 91,
  parentCommentId: null,
  authorNickname: '공개학생',
  authorRole: 'STUDENT',
  content: '단위원 그림이 도움이 됐어요.',
  createdAt: '2026-11-29T10:00:00+09:00',
  updatedAt: null,
  deleted: false,
  canEdit: true,
  canDelete: true,
  canHide: false,
  hiddenByOwner: null,
  mine: true,
  safetyTarget: null,
};

const thread = {
  publicNoteId: 91,
  commentsEnabled: true,
  canManageComments: false,
  canWrite: true,
  comments: [response],
};

describe('communityCommentRepository', () => {
  beforeEach(() => vi.clearAllMocks());

  test('T-S2-COMMENT-01 게스트 조회는 확정 공개 경로와 서버 응답 필드만 소비한다', async () => {
    publicApi.get.mockResolvedValue({
      status: 200,
      message: 'OK',
      data: thread,
    });

    await expect(communityCommentRepository.list(91)).resolves.toEqual(thread);
    expect(publicApi.get).toHaveBeenCalledWith(
      '/mvp-h/public/notes/91/comments'
    );
  });

  test('T-S2-COMMENT-02 등록은 인증 API와 검증한 content만 같은 공개 노트 ID에 전송한다', async () => {
    privateApi.post.mockResolvedValue({
      status: 200,
      message: 'OK',
      data: response,
    });

    await expect(
      communityCommentRepository.create(91, {
        content: '  댓글 내용  ',
        parentCommentId: null,
      })
    ).resolves.toEqual(response);
    expect(privateApi.post).toHaveBeenCalledWith(
      '/mvp-h/public/notes/91/comments',
      { content: '댓글 내용', parentCommentId: null }
    );
  });

  test('T-S2-COMMENT-03 공백 또는 500자 초과 입력은 HTTP 요청 전에 거절한다', async () => {
    await expect(
      communityCommentRepository.create(91, {
        content: '   ',
        parentCommentId: null,
      })
    ).rejects.toThrow();
    await expect(
      communityCommentRepository.create(91, {
        content: '가'.repeat(501),
        parentCommentId: null,
      })
    ).rejects.toThrow();
    expect(privateApi.post).not.toHaveBeenCalled();
  });

  test('T-S2-COMMENT-04 삭제는 공개 노트와 댓글 ID를 함께 보낸 인증 요청만 사용한다', async () => {
    privateApi.delete.mockResolvedValue(undefined);

    await expect(
      communityCommentRepository.remove(91, 21)
    ).resolves.toBeUndefined();
    expect(privateApi.delete).toHaveBeenCalledWith(
      '/mvp-h/public/notes/91/comments/21'
    );
  });

  test('T-S2-COMMENT-10 수정은 작성자 댓글 PATCH 응답을 그대로 검증한다', async () => {
    privateApi.patch.mockResolvedValue({
      status: 200,
      message: 'OK',
      data: { ...response, content: '수정한 댓글' },
    });

    await expect(
      communityCommentRepository.update(91, 21, { content: ' 수정한 댓글 ' })
    ).resolves.toEqual({ ...response, content: '수정한 댓글' });
    expect(privateApi.patch).toHaveBeenCalledWith(
      '/mvp-h/public/notes/91/comments/21',
      { content: '수정한 댓글' }
    );
  });

  test('T-S2-COMMENT-11 노트 작성자 숨김은 visibility PATCH만 사용한다', async () => {
    privateApi.patch.mockResolvedValue({
      status: 200,
      message: 'OK',
      data: null,
    });

    await expect(
      communityCommentRepository.setVisibility(91, 21, true)
    ).resolves.toBeUndefined();
    expect(privateApi.patch).toHaveBeenCalledWith(
      '/mvp-h/public/notes/91/comments/21/visibility',
      { hidden: true }
    );
  });

  test('T-S2-COMMENT-12 댓글 ON OFF는 note settings PATCH 응답을 검증한다', async () => {
    privateApi.patch.mockResolvedValue({
      status: 200,
      message: 'OK',
      data: { publicNoteId: 91, commentsEnabled: false },
    });

    await expect(
      communityCommentRepository.setCommentsEnabled(91, false)
    ).resolves.toEqual({ publicNoteId: 91, commentsEnabled: false });
    expect(privateApi.patch).toHaveBeenCalledWith(
      '/mvp-h/public/notes/91/comment-settings',
      { enabled: false }
    );
  });

  test('T-S2-COMMENT-23 v2 safetyTarget은 기존 COMMENT 신고 경로와 회원 차단 repository를 사용한다', async () => {
    privateApi.post.mockResolvedValue(undefined);
    socialApi.blockFriend.mockResolvedValue(undefined);

    await communityCommentRepository.reportComment(31);
    await communityCommentRepository.blockCommentAuthor(88);

    expect(privateApi.post).toHaveBeenCalledWith(
      '/common/public-content/COMMENT/31/reports',
      { reason: 'INAPPROPRIATE' }
    );
    expect(socialApi.blockFriend).toHaveBeenCalledWith(88);
  });
});
