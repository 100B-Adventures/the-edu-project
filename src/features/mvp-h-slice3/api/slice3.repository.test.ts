import { beforeEach, describe, expect, test, vi } from 'vitest';

import { slice3Repository } from './slice3.repository';

const apiMocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  privateGet: vi.fn(),
  privatePost: vi.fn(),
}));

vi.mock('@/shared/api', () => ({
  api: {
    public: apiMocks,
    private: {
      get: apiMocks.privateGet,
      post: apiMocks.privatePost,
      patch: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

describe('MVP-H S5/S6 레벨 테스트 API 계약', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.localStorage.setItem(
      'odokgong.level.guest-token',
      'local-guest-level-20261128'
    );
  });

  test('T-LT-2 숫자 testId와 같은 X-Guest-Token으로 세 문제를 조회한다', async () => {
    apiMocks.get.mockResolvedValue({
      status: 200,
      message: '성공입니다.',
      data: {
        testId: 41,
        currentStep: 1,
        status: 'IN_PROGRESS',
        problems: [],
      },
    });

    await slice3Repository.levelProblems(41);

    expect(apiMocks.get).toHaveBeenCalledWith(
      '/public/level-tests/41/problems',
      { headers: { 'X-Guest-Token': 'local-guest-level-20261128' } }
    );
  });

  test('T-LT-UPLOAD presign 응답 헤더 그대로 PNG를 PUT하고 숫자 asset id를 반환한다', async () => {
    apiMocks.post.mockResolvedValue({
      status: 200,
      message: '성공입니다.',
      data: {
        mediaAssetList: [
          {
            id: 501,
            fileName: 'solution.png',
            mediaId: 'media-501',
            uploadUrl: 'https://upload.example/level-1',
            headers: { 'Content-Type': 'image/png', 'x-upload': 'signed' },
          },
        ],
      },
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true } satisfies Pick<Response, 'ok'>);
    vi.stubGlobal('fetch', fetchMock);
    const file = new File(['png'], 'solution.png', { type: 'image/png' });

    await expect(
      slice3Repository.uploadLevelHandwriting(41, file)
    ).resolves.toBe(501);
    expect(apiMocks.post).toHaveBeenCalledWith(
      '/public/level-tests/41/media/presign',
      {
        mediaAssetList: [
          {
            fileName: 'solution.png',
            contentType: 'image/png',
            sizeBytes: file.size,
            targetType: 'HANDWRITING_PNG',
          },
        ],
      },
      { headers: { 'X-Guest-Token': 'local-guest-level-20261128' } }
    );
    expect(fetchMock).toHaveBeenCalledWith('https://upload.example/level-1', {
      method: 'PUT',
      headers: { 'Content-Type': 'image/png', 'x-upload': 'signed' },
      body: file,
    });
  });

  test('T-LT-INVALID PNG가 아니거나 5MB를 넘으면 presign을 호출하지 않는다', async () => {
    await expect(
      slice3Repository.uploadLevelHandwriting(
        41,
        new File(['jpg'], 'solution.jpg', { type: 'image/jpeg' })
      )
    ).rejects.toThrow('INVALID_LEVEL_HANDWRITING_FILE');

    const oversized = new File(
      [new Uint8Array(5 * 1024 * 1024 + 1)],
      'big.png',
      {
        type: 'image/png',
      }
    );
    await expect(
      slice3Repository.uploadLevelHandwriting(41, oversized)
    ).rejects.toThrow('INVALID_LEVEL_HANDWRITING_FILE');
    expect(apiMocks.post).not.toHaveBeenCalled();
  });

  test('T-LT-ANSWER 경과 시간과 소유한 필기 id를 기존 답안 API에 연결한다', async () => {
    apiMocks.post.mockResolvedValue(undefined);

    await slice3Repository.answerLevel(41, 101, '4', {
      elapsedSeconds: 37,
      handwritingMediaId: 501,
    });

    expect(apiMocks.post).toHaveBeenCalledWith(
      '/public/level-tests/41/answers',
      {
        problemSetId: 101,
        answer: '4',
        elapsedSeconds: 37,
        handwritingMediaId: 501,
      },
      { headers: { 'X-Guest-Token': 'local-guest-level-20261128' } }
    );
  });

  test('T-LT-REPORT DONE actual fixture의 report exact DTO를 파싱한다', async () => {
    apiMocks.post.mockResolvedValue({
      status: 200,
      message: '성공입니다.',
      data: {
        testId: 41,
        resultCode: 'GRADED',
        summary: '분석 완료',
        status: 'DONE',
        benefitKind: 'NONE',
        disclaimer: '참고 결과예요.',
        report: {
          totalScore: 20,
          gauge: [{ name: 'LEVEL-1', score: 10 }],
          sections: [
            { name: 'LEVEL-1', score: 10, comment: '풀이를 확인했어요.' },
          ],
          styleComment: '식을 먼저 적었어요.',
          disclaimer: 'AI 보조 분석이에요.',
          habits: [
            {
              key: 'concept',
              grade: 'A-',
              comment: '개념을 식으로 설명했어요.',
            },
          ],
          expectedGrade: 3,
          targetGrade: 2,
          confidence: 82,
          handwritingImageUrl: 'https://media.example/solution.png',
        },
      },
    });

    await expect(slice3Repository.submitLevel(41)).resolves.toMatchObject({
      status: 'DONE',
      report: {
        totalScore: 20,
        styleComment: '식을 먼저 적었어요.',
        habits: [{ key: 'concept', grade: 'A-' }],
        expectedGrade: 3,
        targetGrade: 2,
        confidence: 82,
        handwritingImageUrl: 'https://media.example/solution.png',
      },
    });
  });

  test('T-LT-REPORT-SCHEMA DONE 응답에 report 필드가 없으면 조용히 기본값을 만들지 않는다', async () => {
    apiMocks.post.mockResolvedValue({
      status: 200,
      message: '성공입니다.',
      data: {
        testId: 41,
        resultCode: 'GRADED',
        summary: '분석 완료',
        status: 'DONE',
        benefitKind: 'NONE',
        disclaimer: '참고 결과예요.',
      },
    });

    await expect(slice3Repository.submitLevel(41)).rejects.toThrow();
  });
});

describe('MVP-H S2 커뮤니티 API 계약', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('T-S2-API-06 노트 종류는 서버 noteKind 계약으로 조회한다', async () => {
    apiMocks.get.mockResolvedValue({
      status: 200,
      message: '성공입니다.',
      data: [],
    });

    await slice3Repository.feed('NOTE', 'CONCEPT');

    expect(apiMocks.get).toHaveBeenCalledWith('/public/feed', {
      params: { kind: 'NOTE', noteKind: 'CONCEPT' },
    });
  });

  test('T-S2-API-07 자기선언 조회에 노트 필터를 보내지 않는다', async () => {
    apiMocks.get.mockResolvedValue({
      status: 200,
      message: '성공입니다.',
      data: [],
    });

    await slice3Repository.feed('DECLARATION', 'SOLUTION');

    expect(apiMocks.get).toHaveBeenCalledWith('/public/feed', {
      params: { kind: 'DECLARATION' },
    });
  });

  test('T-S2-API-08 서버가 확인한 현재 원본 PNG 메타데이터를 조회한다', async () => {
    apiMocks.privateGet.mockResolvedValue({
      status: 200,
      message: '성공입니다.',
      data: {
        sourceType: 'UNIT_NOTE_PAGE',
        sourceId: 456,
        sourceVersionNo: 3,
        handwritingAssetId: 701,
        sourceImageId: 'media-source-701',
        sourceWidth: 1440,
        sourceHeight: 1920,
        privateSourceImageUrl: 'https://private.example/source-701',
      },
    });

    await expect(
      slice3Repository.publicNoteSourceImage('UNIT_NOTE_PAGE', 456)
    ).resolves.toMatchObject({ sourceVersionNo: 3, sourceWidth: 1440 });
    expect(apiMocks.privateGet).toHaveBeenCalledWith(
      '/common/public-notes/source-image',
      { params: { sourceType: 'UNIT_NOTE_PAGE', sourceId: 456 } }
    );
  });

  test('T-S2-API-09 서버 원본 메타데이터와 원본 픽셀 사각형만 명시한 멱등키로 전송한다', async () => {
    apiMocks.privatePost.mockResolvedValue({
      status: 200,
      message: '성공입니다.',
      data: {
        id: 91,
        status: 'PENDING',
      },
    });

    await slice3Repository.publishNote(
      {
        sourceType: 'UNIT_NOTE_PAGE',
        sourceId: 456,
        sourceVersionNo: 3,
        sourceImageId: 'media-source-701',
        sourceWidth: 1440,
        sourceHeight: 1920,
        rectangles: [{ x: 120, y: 320, width: 440, height: 160 }],
        publicConsent: true,
      },
      'public-note-idempotency-20261128'
    );

    expect(apiMocks.privatePost).toHaveBeenCalledWith(
      '/common/public-notes',
      {
        sourceType: 'UNIT_NOTE_PAGE',
        sourceId: 456,
        sourceVersionNo: 3,
        sourceImageId: 'media-source-701',
        sourceWidth: 1440,
        sourceHeight: 1920,
        rectangles: [{ x: 120, y: 320, width: 440, height: 160 }],
        publicConsent: true,
      },
      {
        headers: {
          'Idempotency-Key': 'public-note-idempotency-20261128',
        },
      }
    );
  });

  test('T-S2-MODERATION-01 outer HTTP status가 아닌 nested data.status PENDING을 접수 결과로 소비한다', async () => {
    apiMocks.privatePost.mockResolvedValue({
      status: 202,
      message: '접수됐습니다.',
      data: { id: 91, status: 'PENDING' },
    });

    await expect(
      slice3Repository.publishNote(
        {
          sourceType: 'UNIT_NOTE_PAGE',
          sourceId: 456,
          sourceVersionNo: 3,
          sourceImageId: 'media-source-701',
          sourceWidth: 1440,
          sourceHeight: 1920,
          rectangles: [{ x: 120, y: 320, width: 440, height: 160 }],
          publicConsent: true,
        },
        'public-note-idempotency-moderation'
      )
    ).resolves.toEqual({ id: 91, status: 'PENDING' });
  });
});
