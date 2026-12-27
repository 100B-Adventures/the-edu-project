import { api } from '@/shared/api';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { conceptNoteCommentRepository } from './concept-note-comment.repository';

vi.mock('@/shared/api', () => ({
  api: {
    private: {
      get: vi.fn(),
      post: vi.fn(),
    },
  },
}));

const privateApi = api.private as unknown as {
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
};

const response = {
  commentId: 123,
  pageId: 10,
  versionId: 20,
  versionNo: 1,
  status: 'READY',
  budgetPool: 'PROGRAM',
  remaining: 2,
  limit: 3,
  period: 'KST_DAY',
  retryAllowed: false,
  summary: '정의와 예시가 잘 이어져 있어요.',
  strengths: ['정의를 먼저 적었어요.'],
  improvements: [],
  references: [],
  createdAt: '2026-11-28T17:00:00',
};

const notGenerated = {
  ...response,
  commentId: null,
  status: 'NOT_GENERATED',
  retryAllowed: true,
  summary: null,
  strengths: [],
  createdAt: null,
};

const inProgress = {
  ...notGenerated,
  status: 'IN_PROGRESS',
  remaining: 1,
  retryAllowed: false,
};

describe('개념노트 AI 코멘트 HTTP 계약', () => {
  beforeEach(() => vi.clearAllMocks());

  test('GET은 실제 pageId와 versionId 경로에서 저장된 코멘트를 읽는다', async () => {
    privateApi.get.mockResolvedValue(response);

    await expect(conceptNoteCommentRepository.get(10, 20)).resolves.toEqual(
      response
    );
    expect(privateApi.get).toHaveBeenCalledWith(
      '/student/unit-notes/pages/10/versions/20/ai-comment'
    );
  });

  test('GET은 유효한 미생성 판의 서버 확정 권리와 nullable content를 읽는다', async () => {
    privateApi.get.mockResolvedValue(notGenerated);

    await expect(conceptNoteCommentRepository.get(10, 20)).resolves.toEqual(
      notGenerated
    );
  });

  test('GET은 진행 중 판을 200 상태 응답으로 읽고 nullable content를 유지한다', async () => {
    privateApi.get.mockResolvedValue(inProgress);

    await expect(conceptNoteCommentRepository.get(10, 20)).resolves.toEqual(
      inProgress
    );
  });

  test('POST는 body, mediaId, pool 없이 서버 확정 pageId와 versionId만 보낸다', async () => {
    privateApi.post.mockResolvedValue(response);

    await expect(
      conceptNoteCommentRepository.generate(10, 20)
    ).resolves.toEqual(response);
    expect(privateApi.post).toHaveBeenCalledWith(
      '/student/unit-notes/pages/10/versions/20/ai-comment'
    );
  });

  test.each(['INELIGIBLE', 'LIMIT_REACHED'])(
    'GET은 서버의 %s 상태를 실패로 버리지 않는다',
    async (status) => {
      privateApi.get.mockResolvedValue({
        ...notGenerated,
        status,
        retryAllowed: false,
      });

      await expect(
        conceptNoteCommentRepository.get(10, 20)
      ).resolves.toMatchObject({ status, retryAllowed: false });
    }
  );
});
