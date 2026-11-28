import { api } from '@/shared/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { repository } from './keyword-map.repository';

vi.mock('@/shared/api', () => ({
  api: {
    private: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

const privateApi = api.private as unknown as {
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
  put: ReturnType<typeof vi.fn>;
};

const extraction = {
  runId: 7001,
  pageId: 91,
  versionId: 401,
  status: 'FAILED',
  errorCode: 'INPUT_NOT_MATERIALIZED',
  keywordCount: 0,
  correctionRevision: 3,
  keywords: [],
};

describe('FR50 keyword-map HTTP 계약', () => {
  beforeEach(() => vi.clearAllMocks());

  it('FR50-HTTP-1 POST는 서버가 인식하는 USER_RETRY payload만 보낸다', async () => {
    privateApi.post.mockResolvedValue(extraction);

    await expect(
      repository.retryExtraction({
        pageId: 91,
        versionId: 401,
        reason: 'USER_RETRY',
      })
    ).resolves.toEqual(extraction);

    expect(privateApi.post).toHaveBeenCalledWith(
      '/student/keyword-map/notes/91/extractions',
      { versionId: 401, reason: 'USER_RETRY' }
    );
  });

  it('FR50-HTTP-2 GET은 실패 원인과 correctionRevision을 손실하지 않는다', async () => {
    privateApi.get.mockResolvedValue(extraction);

    await expect(repository.getExtraction(7001)).resolves.toEqual(extraction);
    expect(privateApi.get).toHaveBeenCalledWith(
      '/student/keyword-map/extractions/7001'
    );
  });

  it('FR50-HTTP-3 PUT은 basisRunId, expectedRevision과 구조화 키워드를 보낸다', async () => {
    privateApi.put.mockResolvedValue({
      mode: 'LIST',
      keywords: [],
      connections: [],
    });

    await repository.replacePageKeywords({
      pageId: 91,
      versionId: 401,
      basisRunId: 7001,
      expectedRevision: 3,
      keywords: [{ canonicalKey: 'dict:calculus:derivative', name: '미분' }],
    });

    expect(privateApi.put).toHaveBeenCalledWith(
      '/student/keyword-map/notes/91/keywords',
      {
        versionId: 401,
        basisRunId: 7001,
        expectedRevision: 3,
        keywords: [{ canonicalKey: 'dict:calculus:derivative', name: '미분' }],
      }
    );
  });

  it('FR50-HTTP-4 latest base 조회는 versionId 파라미터를 보내지 않는다', async () => {
    privateApi.get.mockResolvedValue(extraction);

    await expect(repository.getLatestExtraction(91)).resolves.toEqual(
      extraction
    );
    expect(privateApi.get).toHaveBeenCalledWith(
      '/student/keyword-map/notes/91/extractions/latest',
      undefined
    );
  });

  it('FR50-HTTP-5 latest 판 조회는 실제 versionId만 보낸다', async () => {
    const withKeywords = {
      ...extraction,
      status: 'SUCCEEDED',
      keywords: [
        {
          canonicalKey: 'dict:calculus:derivative',
          name: '미분',
          state: 'PENDING_USER_CONFIRMATION',
        },
      ],
    };
    privateApi.get.mockResolvedValue(withKeywords);

    await expect(repository.getLatestExtraction(91, 401)).resolves.toEqual(
      withKeywords
    );
    expect(privateApi.get).toHaveBeenCalledWith(
      '/student/keyword-map/notes/91/extractions/latest',
      { params: { versionId: 401 } }
    );
  });
});
