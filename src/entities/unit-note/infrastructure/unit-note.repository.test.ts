import { api } from '@/shared/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { repository } from './unit-note.repository';

vi.mock('@/shared/api', () => ({
  api: {
    private: {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

const privateApi = api.private as unknown as {
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
};

const appendResponse = {
  totalPages: 1,
  nodes: [],
  detail: {
    nodeId: 12,
    pages: [
      {
        pageId: 91,
        versionId: 930050,
        position: 1,
        source: 'PEN',
        fileName: 'note.png',
        mimeType: 'image/png',
        sizeBytes: 10,
        viewUrl: null,
        cover: true,
        hiddenByStudent: false,
        teacherId: null,
        teacherMemo: null,
        createdAt: null,
      },
    ],
    teachingLayers: [],
    relatedProblems: [],
    title: null,
  },
};

describe('S10 unit-note page/version HTTP 계약', () => {
  beforeEach(() => vi.clearAllMocks());

  it('S10-VERSION-HTTP-1 append 응답의 실제 initial versionId를 보존한다', async () => {
    privateApi.post.mockResolvedValue(appendResponse);

    await expect(
      repository.appendPages(12, {
        pages: [{ source: 'PEN', mediaId: 'media-1', cover: false }],
      })
    ).resolves.toEqual(appendResponse);

    expect(privateApi.post).toHaveBeenCalledWith(
      '/student/unit-notes/12/pages',
      { pages: [{ source: 'PEN', mediaId: 'media-1', cover: false }] },
      undefined
    );
  });

  it('S10-VERSION-HTTP-2 실제 page의 id/versionNo 목록만 조회한다', async () => {
    const versions = [
      { id: 930050, versionNo: 1 },
      { id: 930051, versionNo: 2 },
    ];
    privateApi.get.mockResolvedValue(versions);

    await expect(repository.getVersions(91)).resolves.toEqual(versions);
    expect(privateApi.get).toHaveBeenCalledWith(
      '/student/unit-notes/pages/91/versions'
    );
  });
});
