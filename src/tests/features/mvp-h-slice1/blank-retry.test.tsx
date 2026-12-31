import { CHOICE_ITEM_CLASS } from '@/features/open-challenge/components/solve/choice-list';
import { BlankRetry } from '@/features/review/components/blank-retry';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { attachPhoto } from '@/tests/attach-photo';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from './helpers';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  upload: vi.fn(),
  uploadPhoto: vi.fn(),
  getConsent: vi.fn(),
  grant: vi.fn(),
  items: [] as Array<Record<string, unknown>>,
  refetchItems: vi.fn(),
  detailError: false,
  staleError: false,
  refetchDetail: vi.fn(),
  startAttempt: vi.fn(),
  ensureAttempt: null as null | (() => Promise<string>),
}));

vi.mock('@/shared/api', () => ({
  api: { private: { get: mocks.get, post: mocks.post } },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));
vi.mock('@/entities/handwriting', () => ({
  handwritingRepository: {
    uploadHandwriting: mocks.upload,
    getConsent: mocks.getConsent,
    grantConsent: mocks.grant,
  },
  settleDeferredStrokes: vi.fn(),
  flushStrokesOutbox: vi.fn(),
}));
vi.mock(
  '@/shared/components/drawing/model/upload-ink-photo',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/shared/components/drawing/model/upload-ink-photo')
    >()),
    uploadInkPhoto: mocks.uploadPhoto,
  })
);
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
  dismissBottomToast: vi.fn(),
}));
vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  SolutionDrawingPad: () => <div data-testid="pad" />,
  usePadControls: () => ({
    tool: 'pen',
    color: '#111111',
    size: 2,
    canUndo: false,
    canRedo: false,
    hasStrokes: false,
    setTool: () => undefined,
    setColor: () => undefined,
    setSize: () => undefined,
    undo: () => undefined,
    redo: () => undefined,
    clear: () => undefined,
    register: () => undefined,
    setFlags: () => undefined,
  }),
  PenOptionsPopover: () => null,
}));
vi.mock('@/features/dashboard/hooks/use-wrong-answer-query', () => ({
  useWrongAnswersQuery: () => ({
    isPending: false,
    data: { items: mocks.items },
    refetch: mocks.refetchItems,
  }),
}));
vi.mock('@/features/open-challenge/components/solve/ai-coach-panel', () => ({
  AiCoachPanel: (props: { ensureAttempt: () => Promise<string> }) => {
    mocks.ensureAttempt = props.ensureAttempt;
    return <div data-testid="ai-coach-stub" />;
  },
}));
vi.mock('@/features/open-challenge/hooks/use-open-challenge', () => ({
  useStartChallengeAttemptMutation: () => ({
    mutateAsync: mocks.startAttempt,
  }),
  useChallengeSolutionMutation: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useMyOpenChallengeDetailQuery: () => ({ data: undefined }),
  useOpenChallengeDetailQuery: (
    _id: string,
    options?: { enabled?: boolean }
  ) => ({
    data:
      options?.enabled === false || mocks.detailError
        ? undefined
        : {
            questionText: '합은?',
            questionImageUrl: null,
            answerType: 'MULTIPLE_CHOICE',
            choices: ['1', '2'],
          },
    isError: mocks.detailError || mocks.staleError,
    refetch: mocks.refetchDetail,
  }),
}));

const RESULT = {
  reviewNo: 3,
  reviewCount: 3,
  graduated: false,
  schedulerVersion: 1,
  countedAsReview: true,
  nextReviewAt: '2026-11-30T09:00:00',
  reward: { granted: true, exp: 30 },
};

describe('시험 항목 S23 백지에 다시 풀기', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getConsent.mockResolvedValue({ granted: true });
    mocks.grant.mockResolvedValue(undefined);
    mocks.items = [
      { id: 501, challengeId: 11, title: '합', questionText: '합은?' },
    ];
    mocks.detailError = false;
    mocks.staleError = false;
    mocks.ensureAttempt = null;
    mocks.startAttempt.mockResolvedValue({ attemptId: '1' });
    mocks.upload.mockResolvedValue({
      pngMediaId: 1,
      strokesMediaId: 2,
      strokesDeferred: false,
      strokeCount: 3,
      strokeBytes: 100,
      strokesSha256: 'a'.repeat(64),
      pngSha256: 'b'.repeat(64),
      schemaVersion: 1,
      layoutWidth: 1024,
      layoutHeight: 1400,
    });
    mocks.post.mockImplementation((url: string) => {
      if (url.endsWith('/blank-sessions')) {
        return Promise.resolve({ blankSessionId: 88, dueNow: true });
      }
      return Promise.resolve(RESULT);
    });
  });

  it('S23-1 화면에 들어오면 blank-sessions 를 한 번 열고 답을 고르기 전엔 제출을 막는다', async () => {
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    expect(await screen.findByTestId('blank-submit')).toBeDisabled();
    // 주 단추가 왜 안 눌리는지 알려 주는 글은 어느 폭에서도 화면에 남는다(1024 폭대는 윗줄로 내린다)
    const status = screen.getByText(
      /아직 답을 고르지 않았어요|맞았는지 골라 주세요/
    );
    expect(status.className).not.toContain('sr-only');
    expect(status).toHaveClass('shell:max-odok-wide:basis-full');
    expect(mocks.post.mock.calls[0]![0]).toBe(
      '/student/wrong-answers/501/blank-sessions'
    );
    expect(mocks.post).toHaveBeenCalledTimes(1);
  });

  it.each([
    [1280, false],
    [1024, true],
    [390, true],
  ])(
    '디자인 비교 A-G1: 답 칸 없는 문제의 맞았어요·틀렸어요는 %i 폭에서 아래 막대에 있고 좁은 답 줄에 눌려 넘치지 않는다',
    async (width, asStatus) => {
      const original = window.matchMedia;
      window.matchMedia = ((query: string) => ({
        matches:
          width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 1e9),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      })) as unknown as typeof window.matchMedia;
      mocks.items = [
        {
          id: 501,
          challengeId: null,
          title: '사진으로 가져온 문제',
          questionImageUrl: 'https://example.test/q.png',
        } as never,
      ];
      try {
        renderWithQuery(<BlankRetry wrongAnswerId={501} />);
        await screen.findByRole('button', { name: '맞았어요' });
        // 긴 문제 그림에 밀리지 않게 문제 카드가 아니라 아래 막대에 한 벌만 있다
        const line = screen.getByTestId('blank-answer-line');
        expect(
          screen.getByRole('toolbar', { name: '쓰기 도구와 참고' })
        ).toContainElement(screen.getByRole('button', { name: '틀렸어요' }));
        expect(line).not.toHaveClass('w-40');
        if (asStatus) {
          // 1280 미만은 안내 글 자리를 대신한다: 안내 글과 같이 두면 막대가 한 줄 더 꺾인다
          expect(line).toHaveClass(
            'shell:max-odok-wide:basis-full',
            'max-shell:basis-full'
          );
          expect(screen.queryByText('맞았는지 골라 주세요')).toBeNull();
        } else {
          expect(screen.getByText('맞았는지 골라 주세요')).toBeInTheDocument();
        }
      } finally {
        window.matchMedia = original;
      }
    }
  );

  it('#923 후속: 백지 보기도 풀이와 같은 줄바꿈 규칙을 쓴다(숫자는 그대로, 긴 글은 낱말 사이에서 꺾임)', async () => {
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    const chip = (await screen.findAllByTestId('blank-choice'))[0]!;
    expect(chip).toHaveClass(...CHOICE_ITEM_CLASS.split(' '), 'max-shell:px-2');
    expect(chip).not.toHaveClass('whitespace-nowrap');
  });

  it('S23-2 답을 고르고 제출하면 selectedAnswer 만 보내고(selfJudgement 는 null) 얻은 EXP 를 보인다', async () => {
    const user = userEvent.setup();
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click((await screen.findAllByTestId('blank-choice'))[1]!);
    await user.click(screen.getByTestId('blank-submit'));
    await waitFor(() =>
      expect(screen.getByTestId('blank-reward')).toHaveTextContent('+30 EXP')
    );
    const call = mocks.post.mock.calls.find((c) =>
      String(c[0]).endsWith('/blank-retries')
    );
    expect(call?.[1]).toMatchObject({
      blankSessionId: 88,
      selectedAnswer: '2',
      selfJudgement: null,
    });
  });

  it('S23-16 다음 회독 날짜 전에 마치면 "다음 회독은 MM/DD 부터 쳐요" 가 보이고 EXP 와 회차 문구는 없다 (PRD AC-60l)', async () => {
    mocks.post.mockImplementation((url: string) => {
      if (url.endsWith('/blank-sessions')) {
        return Promise.resolve({ blankSessionId: 88, dueNow: false });
      }
      return Promise.resolve({
        reviewNo: 1,
        reviewCount: 1,
        graduated: false,
        schedulerVersion: 2,
        countedAsReview: false,
        nextReviewAt: '2026-12-21T00:00:00',
        reward: { granted: false, exp: 0, reason: 'NOT_DUE' },
      });
    });
    const user = userEvent.setup();
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click((await screen.findAllByTestId('blank-choice'))[1]!);
    await user.click(screen.getByTestId('blank-submit'));
    await waitFor(() =>
      expect(screen.getByTestId('blank-next-review')).toHaveTextContent(
        '다음 회독은 12/21 부터 쳐요'
      )
    );
    expect(screen.queryByTestId('blank-reward')).not.toBeInTheDocument();
    expect(screen.getByTestId('blank-result')).not.toHaveTextContent('회독 ·');
    expect(screen.getByTestId('blank-result')).not.toHaveTextContent(
      '잊을 때쯤 N회독에 다시 나와요'
    );
  });

  it('S23-12 종이 풀이 사진을 올리면 사진 개체로 붙고 제출할 때 사진 목록(mediaId)이 함께 올라간다 (TC-320-14)', async () => {
    mocks.uploadPhoto.mockResolvedValue({
      mediaId: 'm-paper',
      ar: 0.75,
      naturalWidth: 1200,
      bytes: 1000,
      src: 'blob:paper',
    });
    const user = userEvent.setup();
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click((await screen.findAllByTestId('blank-choice'))[1]!);
    await attachPhoto(
      user,
      new File(['x'], 'paper.png', { type: 'image/png' })
    );
    await waitFor(() => expect(mocks.uploadPhoto).toHaveBeenCalled());
    expect(screen.queryByTestId('blank-paper-chip')).toBeNull();
    await user.click(screen.getByTestId('blank-submit'));
    await waitFor(() => expect(mocks.upload).toHaveBeenCalled());
    const input = mocks.upload.mock.calls[0]?.[0] as {
      photos: Array<{ mediaId: string }>;
    };
    expect(input.photos.map((photo) => photo.mediaId)).toEqual(['m-paper']);
    expect(input).not.toHaveProperty('paperPhoto');
  });

  it('S23-12b 거절: 사진 올리기가 실패하면 사진이 붙지 않아 제출에 사진 목록이 비어 있다', async () => {
    mocks.uploadPhoto.mockRejectedValue(new Error('network'));
    const user = userEvent.setup();
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click((await screen.findAllByTestId('blank-choice'))[1]!);
    await attachPhoto(
      user,
      new File(['x'], 'paper.png', { type: 'image/png' })
    );
    await waitFor(() => expect(mocks.uploadPhoto).toHaveBeenCalled());
    await user.click(screen.getByTestId('blank-submit'));
    await waitFor(() => expect(mocks.upload).toHaveBeenCalled());
    const input = mocks.upload.mock.calls[0]?.[0] as { photos: unknown[] };
    expect(input.photos).toEqual([]);
  });

  it('S23-7 거절: 손글씨 업로드가 끝나기 전에 제출을 연달아 눌러도 마무리는 한 번만 보낸다', async () => {
    const user = userEvent.setup();
    let release: (value: unknown) => void = () => {};
    mocks.upload.mockImplementation(
      () => new Promise((resolve) => (release = resolve))
    );
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click((await screen.findAllByTestId('blank-choice'))[1]!);
    await user.dblClick(screen.getByTestId('blank-submit'));
    expect(mocks.upload).toHaveBeenCalledTimes(1);
    release({
      pngMediaId: 1,
      strokesMediaId: 2,
      strokesDeferred: false,
      strokeCount: 3,
      strokeBytes: 100,
      strokesSha256: 'a'.repeat(64),
      pngSha256: 'b'.repeat(64),
      schemaVersion: 1,
      layoutWidth: 1024,
      layoutHeight: 1400,
    });
    await waitFor(() =>
      expect(screen.getByTestId('blank-reward')).toBeInTheDocument()
    );
    const finishes = mocks.post.mock.calls.filter((c) =>
      String(c[0]).endsWith('/blank-retries')
    );
    expect(finishes).toHaveLength(1);
  });

  const PNG_ONLY_REF = {
    pngMediaId: 1,
    strokesMediaId: null,
    strokesDeferred: false,
    strokeCount: 0,
    strokeBytes: 0,
    strokesSha256: null,
    pngSha256: 'b'.repeat(64),
    schemaVersion: 1,
    layoutWidth: 1024,
    layoutHeight: 1400,
  };
  const finishes = () =>
    mocks.post.mock.calls.filter((c) =>
      String(c[0]).endsWith('/blank-retries')
    );

  it('S23-8 거절: 동의가 없고 나중에 를 누르면 획 좌표 없이 PNG 한 장으로 다 풀었어요를 보낸다 (2회차 P1-5)', async () => {
    const user = userEvent.setup();
    mocks.getConsent.mockResolvedValue({ granted: false });
    mocks.upload.mockResolvedValue(PNG_ONLY_REF);
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click((await screen.findAllByTestId('blank-choice'))[1]!);
    await user.click(screen.getByTestId('blank-submit'));
    await user.click(await screen.findByTestId('consent-decline'));
    await waitFor(() =>
      expect(screen.getByTestId('blank-reward')).toBeInTheDocument()
    );
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.objectContaining({ pngOnly: true })
    );
    expect(finishes()).toHaveLength(1);
    const body = finishes()[0]![1] as {
      handwriting: { strokesMediaId: number | null };
    };
    expect(body.handwriting.strokesMediaId).toBeNull();
  });

  it('S23-8b 서버가 동의문 버전 변경(CONSENT_REQUIRED)을 주고 다시 거절하면 획 없는 PNG 로 다시 올려 보낸다', async () => {
    const user = userEvent.setup();
    mocks.upload
      .mockResolvedValueOnce({
        ...PNG_ONLY_REF,
        strokesMediaId: 2,
        strokeCount: 3,
        strokeBytes: 100,
        strokesSha256: 'a'.repeat(64),
      })
      .mockResolvedValueOnce(PNG_ONLY_REF);
    let finishCalls = 0;
    mocks.post.mockImplementation((url: string) => {
      if (url.endsWith('/blank-sessions')) {
        return Promise.resolve({ blankSessionId: 88, dueNow: true });
      }
      finishCalls += 1;
      if (finishCalls === 1) {
        return Promise.reject(
          new AxiosError('x', '400', undefined, undefined, {
            status: 400,
            data: {
              code: 'CONSENT_REQUIRED',
              message: '동의 필요',
              data: { consentType: 'HANDWRITING_STORE' },
            },
            statusText: '',
            headers: {},
            config: {} as never,
          })
        );
      }
      return Promise.resolve(RESULT);
    });
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click((await screen.findAllByTestId('blank-choice'))[1]!);
    await user.click(screen.getByTestId('blank-submit'));
    mocks.getConsent.mockResolvedValue({ granted: false });
    await user.click(await screen.findByTestId('consent-decline'));
    await waitFor(() => expect(finishes()).toHaveLength(2));
    expect(mocks.upload).toHaveBeenCalledTimes(2);
    expect(mocks.upload).toHaveBeenLastCalledWith(
      expect.objectContaining({ pngOnly: true })
    );
    const second = finishes()[1]![1] as {
      handwriting: { strokesMediaId: number | null };
    };
    expect(second.handwriting.strokesMediaId).toBeNull();
  });

  it('S23-9 동의가 없으면 창에서 동의를 기록한 뒤에 업로드하고 마무리를 보낸다', async () => {
    const user = userEvent.setup();
    mocks.getConsent.mockResolvedValue({ granted: false });
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click((await screen.findAllByTestId('blank-choice'))[1]!);
    await user.click(screen.getByTestId('blank-submit'));
    expect(mocks.upload).not.toHaveBeenCalled();
    await user.click(await screen.findByTestId('consent-agree'));
    await waitFor(() =>
      expect(screen.getByTestId('blank-reward')).toBeInTheDocument()
    );
    expect(mocks.grant).toHaveBeenCalledWith('HANDWRITING_STORE');
    expect(mocks.upload).toHaveBeenCalledTimes(1);
  });

  it('S23-3 답칸이 없는 문제는 맞았어요/틀렸어요를 골라야 제출되고 selectedAnswer 는 null 이다', async () => {
    const user = userEvent.setup();
    mocks.items = [{ id: 501, challengeId: null, title: '교재 12번' }];
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    expect(await screen.findByTestId('blank-submit')).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '맞았어요' }));
    await user.click(screen.getByTestId('blank-submit'));
    await waitFor(() =>
      expect(screen.getByTestId('blank-result')).toBeInTheDocument()
    );
    const call = mocks.post.mock.calls.find((c) =>
      String(c[0]).endsWith('/blank-retries')
    );
    expect(call?.[1]).toMatchObject({
      selfJudgement: 'CORRECT',
      selectedAnswer: null,
    });
  });

  it('T-BLANK-3111 저장하면 풀던 화면 위에 결과 창과 알림이 뜬다', async () => {
    const user = userEvent.setup();
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click((await screen.findAllByTestId('blank-choice'))[1]!);
    await user.click(screen.getByTestId('blank-submit'));
    const dialog = await screen.findByRole('dialog', {
      name: '내 풀이노트에 등록됐어요',
    });
    expect(dialog).toBe(screen.getByTestId('blank-result'));
    // 화면을 갈아 끼우지 않는다.
    expect(screen.getByTestId('blank-submit')).toBeInTheDocument();
    expect(showBottomToast).toHaveBeenCalledWith(
      expect.stringContaining('+30 EXP')
    );
  });

  // 풀이노트에서 연 0회독 행(SELF_BLANK)은 오답 목록에 없다. 화면은 시작 응답의 challengeId 로 문제를 찾는다.
  it('S23-17 목록에 없는 문제도 시작 응답의 challengeId 로 문제와 보기가 보이고 고른 답으로 제출한다', async () => {
    mocks.items = [];
    mocks.post.mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith('/blank-sessions')
          ? { blankSessionId: 88, dueNow: true, challengeId: 11 }
          : RESULT
      )
    );
    const user = userEvent.setup();
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click((await screen.findAllByTestId('blank-choice'))[1]!);
    expect(screen.getByText('합은?')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '맞았어요' })
    ).not.toBeInTheDocument();
    await user.click(screen.getByTestId('blank-submit'));
    await waitFor(() =>
      expect(screen.getByTestId('blank-result')).toBeInTheDocument()
    );
    const call = mocks.post.mock.calls.find((c) =>
      String(c[0]).endsWith('/blank-retries')
    );
    expect(call?.[1]).toMatchObject({
      selectedAnswer: '2',
      selfJudgement: null,
    });
  });

  it('S23-18 거절: challengeId 없는 옛 응답이고 목록에도 없으면 맞았어요 대신 오류와 다시 불러오기를 보인다', async () => {
    mocks.items = [];
    const user = userEvent.setup();
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '불러오지 못했어요 · 다시'
    );
    expect(
      screen.queryByRole('button', { name: '맞았어요' })
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('blank-submit')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(mocks.refetchItems).toHaveBeenCalledTimes(1);
  });

  it('S23-19 거절: 목록에 없는 문제의 상세 조회가 실패하면 오류를 보이고 다시 부른다', async () => {
    mocks.items = [];
    mocks.detailError = true;
    mocks.post.mockResolvedValue({
      blankSessionId: 88,
      dueNow: true,
      challengeId: 11,
    });
    const user = userEvent.setup();
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click(
      await screen.findByRole('button', { name: '다시 불러오기' })
    );
    expect(mocks.refetchDetail).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('blank-submit')).not.toBeInTheDocument();
  });

  it('S23-20 목록에 없는 문제를 이미 받았으면 다시 받기가 실패해도 쓰던 화면이 남는다', async () => {
    mocks.items = [];
    mocks.staleError = true;
    mocks.post.mockResolvedValue({
      blankSessionId: 88,
      dueNow: true,
      challengeId: 11,
    });
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    expect(await screen.findByTestId('blank-submit')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('S23-21 저장한 문제가 오답 목록에서 빠져도 결과 창을 오류 안내가 덮지 않는다', async () => {
    mocks.items = [
      {
        id: 501,
        challengeId: null,
        title: '사진으로 가져온 문제',
        questionText: '합은?',
      },
    ];
    mocks.post.mockImplementation((url: string) => {
      if (url.endsWith('/blank-sessions')) {
        return Promise.resolve({ blankSessionId: 88, dueNow: true });
      }
      mocks.items = [];
      return Promise.resolve(RESULT);
    });
    const user = userEvent.setup();
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click(await screen.findByRole('button', { name: '맞았어요' }));
    await user.click(screen.getByTestId('blank-submit'));
    expect(await screen.findByTestId('blank-result')).toBeInTheDocument();
    expect(
      screen.queryByText('불러오지 못했어요 · 다시')
    ).not.toBeInTheDocument();
  });

  it('S23-10 마무리가 BLANK_SESSION_EXPIRED 로 거절돼도 필기는 그대로 두고 새로 시작할 수 있다 (교차 리뷰 P1-13)', async () => {
    const user = userEvent.setup();
    let sessions = 0;
    mocks.post.mockImplementation((url: string) => {
      if (url.endsWith('/blank-sessions')) {
        sessions += 1;
        return Promise.resolve({ blankSessionId: 87 + sessions, dueNow: true });
      }
      return Promise.reject(
        new AxiosError('x', '409', undefined, undefined, {
          status: 409,
          data: { code: 'BLANK_SESSION_EXPIRED', message: '만료' },
          statusText: '',
          headers: {},
          config: {} as never,
        })
      );
    });
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click((await screen.findAllByTestId('blank-choice'))[1]!);
    await user.click(screen.getByTestId('blank-submit'));
    expect(await screen.findByTestId('blank-expired')).toHaveTextContent(
      '쓰던 필기는 이 기기에 남아 있어서'
    );
    // 필기 보기: 안내만 접히고 화면(필기 칸·답)은 그대로다.
    await user.click(screen.getByTestId('blank-expired-view'));
    expect(screen.queryByTestId('blank-expired')).toBeNull();
    expect(screen.getByTestId('blank-submit')).toBeInTheDocument();
    await user.click(screen.getByTestId('blank-submit'));
    await user.click(await screen.findByTestId('blank-expired-restart'));
    await waitFor(() => expect(sessions).toBe(2));
    await waitFor(() =>
      expect(screen.queryByTestId('blank-expired')).toBeNull()
    );
    // 새 세션 번호(89 가 아닌 88)로 다시 보낸다.
    await user.click(screen.getByTestId('blank-submit'));
    const finishes = mocks.post.mock.calls.filter((c) =>
      String(c[0]).endsWith('/blank-retries')
    );
    expect(finishes.at(-1)![1]).toMatchObject({ blankSessionId: 89 });
  });

  it('S23-11 마무리 요청은 세션 번호를 키로 한 Idempotency-Key 를 보낸다 (교차 리뷰 P1-6)', async () => {
    const user = userEvent.setup();
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await user.click((await screen.findAllByTestId('blank-choice'))[1]!);
    await user.click(screen.getByTestId('blank-submit'));
    await waitFor(() =>
      expect(screen.getByTestId('blank-reward')).toBeInTheDocument()
    );
    const call = mocks.post.mock.calls.find((c) =>
      String(c[0]).endsWith('/blank-retries')
    );
    expect(call?.[2]).toEqual({ headers: { 'Idempotency-Key': 'blank-88' } });
  });

  it('S23-13 문제와 풀이 칸은 반반 두 칸이고 제출은 아래 도구 줄 안에 있어 캔버스를 덮지 않는다', async () => {
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    const submit = await screen.findByTestId('blank-submit');
    // 백지는 반반 보기로 열린다(시안 solve.html 백지 단계): 두 칸 격자는 보기에 따라 비율이 바뀐다
    expect(screen.getByTestId('edit-shell-root')).toHaveAttribute(
      'data-view',
      'split'
    );
    // 시안 백지 반반: 문제 칸보다 풀이 칸이 넓다(40 : 60)
    expect(screen.getByTestId('solve-edit-body').className).toContain(
      'grid-cols-[4fr_6fr]'
    );
    expect(
      within(screen.getByTestId('edit-bottom-bar')).getByTestId('blank-submit')
    ).toBe(submit);
    expect(submit.closest('.fixed')).toBeNull();
    expect(screen.getByRole('region', { name: '문제' })).toBeVisible();
    expect(screen.getByRole('region', { name: '풀이 칸' })).toBeVisible();
  });
  it('S23-14 시안 A108: 백지 오른쪽 줄에 해설 30 포인트 단추가 있고 누르면 해설 창이 열린다', async () => {
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await screen.findByTestId('blank-submit');
    const button = await screen.findByTestId('edit-rail-explanation');
    expect(button).toHaveTextContent('30 포인트');
    await userEvent.click(button);
    expect(await screen.findByRole('heading', { name: '해설' })).toBeVisible();
  });
  it('S23-14b 해설 창과 AI 질문 창이 동시에 시도를 달라고 해도 문제 시도는 하나만 만든다', async () => {
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await screen.findByTestId('blank-submit');
    await userEvent.click(await screen.findByTestId('edit-rail-ai-ask'));
    await waitFor(() => expect(mocks.ensureAttempt).not.toBeNull());

    const ensure = mocks.ensureAttempt!;
    await expect(Promise.all([ensure(), ensure()])).resolves.toEqual([
      '1',
      '1',
    ]);
    expect(mocks.startAttempt).toHaveBeenCalledTimes(1);
  });
  it('S23-14c 문제 시도 만들기가 실패하면 다음 요청이 다시 만든다', async () => {
    mocks.startAttempt.mockRejectedValueOnce(new Error('network'));
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await screen.findByTestId('blank-submit');
    await userEvent.click(await screen.findByTestId('edit-rail-ai-ask'));
    await waitFor(() => expect(mocks.ensureAttempt).not.toBeNull());

    await expect(mocks.ensureAttempt!()).rejects.toThrow('network');
    await expect(mocks.ensureAttempt!()).resolves.toBe('1');
    expect(mocks.startAttempt).toHaveBeenCalledTimes(2);
  });
  it('S23-15 풀이노트에서 붙여 둔 해설 창은 백지가 열릴 때 저장된 배치에서 빠져 닫힌 채 시작한다', async () => {
    localStorage.setItem(
      'odk.solve.dock',
      JSON.stringify({
        docked: ['explanation', 'references'],
        floating: {},
        fullscreenId: null,
      })
    );
    renderWithQuery(<BlankRetry wrongAnswerId={501} />);
    await screen.findByTestId('blank-submit');
    expect(screen.queryByRole('heading', { name: '해설' })).toBeNull();
    expect(
      JSON.parse(localStorage.getItem('odk.solve.dock') ?? '{}').docked
    ).toEqual(['references']);
  });
});
