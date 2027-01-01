import { repository as openChallenge } from '@/entities/open-challenge/infrastructure/open-challenge.repository';
import { repository as unitNote } from '@/entities/unit-note/infrastructure/unit-note.repository';
import { reviewRepository } from '@/entities/wrong-answer/infrastructure/review.repository';
import { repository as wrongAnswer } from '@/entities/wrong-answer/infrastructure/wrong-answer.repository';
import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/shared/lib/api-utils', async (original) => ({
  ...(await original<typeof import('@/shared/lib/api-utils')>()),
  unwrapEnvelope: vi.fn(),
}));

const gtag = vi.fn();
const names = () => gtag.mock.calls.map((call) => call[1]);

beforeEach(() => {
  vi.restoreAllMocks();
  vi.mocked(unwrapEnvelope).mockReset();
  gtag.mockReset();
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.gtag = gtag;
});

const ok = (body: unknown) => {
  vi.mocked(unwrapEnvelope).mockReturnValue(body as never);
  for (const client of [api.private, api.public]) {
    vi.spyOn(client, 'post').mockResolvedValue({} as never);
    vi.spyOn(client, 'patch').mockResolvedValue({} as never);
  }
};
const fail = () => {
  for (const client of [api.private, api.public]) {
    vi.spyOn(client, 'post').mockRejectedValue(new Error('500'));
    vi.spyOn(client, 'patch').mockRejectedValue(new Error('500'));
  }
};

const points: Array<[string, string, unknown, () => Promise<unknown>]> = [
  [
    '비회원 풀이 채점',
    'solve_submit',
    { correct: true },
    () => openChallenge.gradeAsGuest('1', '3'),
  ],
  [
    '로그인 학생 답 제출',
    'solve_submit',
    {
      isCorrect: true,
      correctAnswer: '3',
      participantCount: 1,
      passRate: null,
    },
    () => openChallenge.submitAnswer('1', { selectedAnswer: '3' }),
  ],
  [
    '개념노트 새 판 저장',
    'concept_note_save',
    { id: 1, versionNo: 2 },
    () => collaborationApi.saveVersion(1, 2, '{"text":"내 글"}'),
  ],
  [
    '개념노트 새 쪽 저장',
    'concept_note_save',
    {},
    () =>
      unitNote.appendPages(1, {
        pages: [
          { source: 'PEN', mediaId: 'm', cover: false, handwriting: '{}' },
        ],
      }),
  ],
  [
    '오답 회독',
    'review_submit',
    { reviewNo: 2 },
    () =>
      wrongAnswer.reviewWrongAnswer(9, {
        isCorrect: true,
        usedHint: false,
        usedAi: false,
      }),
  ],
  [
    '레벨 테스트 시작',
    'level_test_start',
    { testId: 5, status: 'IN_PROGRESS' },
    () => slice3Repository.startLevel({} as never),
  ],
  [
    '레벨 테스트 제출',
    'level_test_submit',
    {},
    () => slice3Repository.submitLevel(5),
  ],
];

describe('이벤트를 거는 자리', () => {
  it.each(points)(
    '%s: 서버가 성공이라고 답하면 %s 한 번',
    async (_, name, body, call) => {
      ok(body);
      await call();
      await call();
      expect(names()).toEqual([name]);
      expect(JSON.stringify(gtag.mock.calls)).not.toContain('내 글');
    }
  );

  it.each(points)('%s: 실패하면 0번', async (_, _name, _body, call) => {
    fail();
    await expect(call()).rejects.toThrow();
    expect(gtag).not.toHaveBeenCalled();
  });

  it('빈 쪽 넣기는 노트 저장으로 세지 않는다', async () => {
    ok({});
    await unitNote.appendPages(1, {
      pages: [{ source: 'PEN', mediaId: 'm', cover: false }],
    });
    expect(gtag).not.toHaveBeenCalled();
  });

  it('백지 다시 풀기는 회독으로 센 것만 보낸다', async () => {
    vi.spyOn(
      (await import('@/entities/wrong-answer/infrastructure/review.dto'))
        .reviewPayload.blankRetryRequest,
      'parse'
    ).mockReturnValue({} as never);
    ok({ reviewNo: 2, countedAsReview: false });
    await reviewRepository.finishBlankRetry(9, {} as never);
    expect(gtag).not.toHaveBeenCalled();

    ok({ reviewNo: 2, countedAsReview: true });
    await reviewRepository.finishBlankRetry(9, {} as never);
    expect(names()).toEqual(['review_submit']);
  });

  it('이미 제출된 레벨 테스트를 다시 열면 시작으로 세지 않는다', async () => {
    ok({ testId: 5, status: 'SUBMITTED' });
    await slice3Repository.startLevel({} as never);
    expect(gtag).not.toHaveBeenCalled();
  });
});
