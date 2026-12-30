import mockRouter from 'next-router-mock';
import { useSearchParams } from 'next/navigation';

import { renderWithProviders } from '@/tests/utils';
import { IsRestoringProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { useOpenChallengeDetailQuery } from '../../hooks/use-open-challenge';
import { ChallengeSolveClient } from './challenge-solve-client';

const solveMocks = vi.hoisted(() => ({
  invitePreview: vi.fn(),
  challengeHistory: vi.fn(),
  startAttemptAsync: vi.fn(),
  submitAnswerAsync: vi.fn(),
  createReviewAsync: vi.fn(),
  finishSessionAsync: vi.fn(),
  uploadDrawingAsync: vi.fn(),
  submittedNote: vi.fn(),
}));

vi.mock('@/features/solution-note/hooks/use-solution-note', () => ({
  useSubmittedSolutionNoteQuery: vi.fn(() => solveMocks.submittedNote()),
}));

/* ────────────────────────────────────────────────────────
 * 훅 모킹 — 실제 API 호출 없이 쿼리/뮤테이션 상태를 직접 주입
 * ──────────────────────────────────────────────────────*/

vi.mock('../../hooks/use-open-challenge', () => ({
  useOpenChallengeDetailQuery: vi.fn(),
  useCoachOpeningQuery: vi.fn(() => ({ data: undefined })),
  useChallengePairQuery: vi.fn(() => ({ data: undefined })),
  useMyOpenChallengeDetailQuery: vi.fn(() => solveMocks.challengeHistory()),
  useStartChallengeAttemptMutation: vi.fn(() => ({
    mutateAsync: solveMocks.startAttemptAsync,
    isPending: false,
  })),
  useChallengeSolutionMutation: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
  })),
  useSubmitChallengeAnswerMutation: vi.fn(() => ({
    mutateAsync: solveMocks.submitAnswerAsync,
    isPending: false,
  })),
  useGuestGradeChallengeMutation: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
  })),
  useCreateChallengeReviewMutation: vi.fn(() => ({
    mutateAsync: solveMocks.createReviewAsync,
  })),
  useFinishAiCoachingSessionMutation: vi.fn(() => ({
    mutateAsync: solveMocks.finishSessionAsync,
    isPending: false,
  })),
}));

vi.mock('@/features/social/hooks', () => ({
  usePublicInvitePreviewQuery: vi.fn(() => solveMocks.invitePreview()),
  useClaimGuestSessionMutation: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
}));

vi.mock('@/features/social', () => ({
  ChallengeShareButton: () => null,
}));

vi.mock('@/features/point/hooks/use-point', () => ({
  useSolutionViewCostQuery: () => ({ data: undefined }),
  useMyPointWalletQuery: vi.fn(() => ({ data: { balance: 1200 } })),
}));

vi.mock('@/shared/components/drawing', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/shared/components/drawing')>();
  return {
    ...actual,
    useDrawingUpload: vi.fn(() => ({
      uploadDrawingAsync: solveMocks.uploadDrawingAsync,
      isUploading: false,
    })),
    exportStrokesToDataURL: vi.fn(() => 'data:image/png;base64,test'),
    SolutionDrawingPad: ({
      onStrokesChange,
    }: {
      onStrokesChange?: (strokes: unknown[]) => void;
    }) => (
      <button
        type="button"
        data-testid="mock-draw-stroke"
        onClick={() =>
          onStrokesChange?.([
            {
              id: 'stroke-1',
              pageNumber: 1,
              points: [
                { x: 0.1, y: 0.1 },
                { x: 0.2, y: 0.2 },
              ],
              color: '#111111',
              size: 3,
              tool: 'pen',
            },
          ])
        }
      >
        획 그리기
      </button>
    ),
  };
});

vi.mock('@/shared/lib/analytics', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/shared/lib/analytics')>();
  return { ...actual, trackOcStart: vi.fn(), trackOcSubmit: vi.fn() };
});

vi.mock('./ai-coach-panel', () => ({
  AiCoachPanel: ({
    ensureAttempt,
  }: {
    ensureAttempt: () => Promise<string>;
  }) => (
    <button
      type="button"
      data-testid="mock-coach-ensure-attempt"
      onClick={() => void ensureAttempt()}
    >
      코치 시도 시작
    </button>
  ),
}));

const CHALLENGE_ID = '4167';

const baseChallenge = {
  id: 4167,
  subject: '수학',
  topic: '이차방정식',
  questionText: '다음 문제를 풀어보세요.',
  questionImageUrl: null,
  choices: ['1', '2', '3', '4'],
};

describe('ChallengeSolveClient (오픈챌린지 풀이 화면 가드)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    Object.values(solveMocks).forEach((mock) => mock.mockReset());
    solveMocks.invitePreview.mockReturnValue({ data: undefined });
    solveMocks.challengeHistory.mockReturnValue({ data: undefined });
    solveMocks.submittedNote.mockReturnValue({
      isChecking: false,
      noteId: null,
    });
  });
  afterEach(() => cleanup());

  test('T-D15-1 이미 제출한 문제에 다시 들어오면 풀이 화면 대신 풀이노트로 보내고 시도를 만들지 않는다', async () => {
    solveMocks.submittedNote.mockReturnValue({ isChecking: false, noteId: 88 });
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn
      />
    );

    await waitFor(() =>
      expect(mockRouter.asPath).toBe('/dashboard/student/solution-notes/88')
    );
    expect(
      screen.queryByTestId('challenge-submit-button')
    ).not.toBeInTheDocument();
    expect(solveMocks.startAttemptAsync).not.toHaveBeenCalled();
    expect(solveMocks.submitAnswerAsync).not.toHaveBeenCalled();
  });

  test('#923 비회원 풀이: 그림 주소가 이상해도 죽지 않고 오류 카드가 뜬다', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: { ...baseChallenge, questionImageUrl: 'images/q.png' },
      isLoading: false,
      isError: false,
    } as never);
    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn={false}
      />
    );
    expect(
      screen.getByTestId('solve-question-image-error')
    ).toBeInTheDocument();
  });

  test('T-D15-2 제출 이력이 없으면 풀이 화면이 그대로 열린다', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn
      />
    );

    expect(screen.getByTestId('challenge-submit-button')).toBeInTheDocument();
  });

  test('로그인 학생 풀이 화면에도 손풀이 공개 안내가 뜨고, 서버에 없는 30일 삭제는 말하지 않는다', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn
      />
    );

    const notice = screen.getByTestId('solve-share-notice');
    expect(notice).toHaveTextContent('내 이름과 함께 보여요');
    expect(notice).toHaveTextContent('결과 화면에서 내릴 수 있어요');
    expect(notice).not.toHaveTextContent('30일');
  });

  test('선택지가 없는 문제(주관식 등)는 풀이 UI 대신 미지원 안내를 보여준다', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: { ...baseChallenge, choices: [] },
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn={false}
      />
    );

    expect(
      screen.getByText('아직 지원하지 않는 문제 유형이에요.')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '다른 문제 풀러가기' })
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId('challenge-submit-button')
    ).not.toBeInTheDocument();
  });

  test('단답형(answerType=SHORT_ANSWER)은 choices가 비어있어도 미지원 안내 대신 답 입력칸을 보여준다', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: { ...baseChallenge, choices: [], answerType: 'SHORT_ANSWER' },
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn={false}
      />
    );

    expect(screen.getByTestId('short-answer-input')).toBeInTheDocument();
    expect(
      screen.queryByText('아직 지원하지 않는 문제 유형이에요.')
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('challenge-submit-button')).toBeInTheDocument();
  });

  test('단답형 제출 버튼은 빈 값일 때 비활성, 값을 입력하면 활성화된다', async () => {
    const user = userEvent.setup();
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: { ...baseChallenge, choices: [], answerType: 'SHORT_ANSWER' },
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn={false}
      />
    );

    const submitButton = screen.getByTestId('challenge-submit-button');
    expect(submitButton).toBeDisabled();

    await user.type(screen.getByTestId('short-answer-input'), '42');

    expect(submitButton).not.toBeDisabled();
  });

  test('존재하지 않는 challengeId(404)는 에러 안내와 목록 CTA를 보여준다', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId="999999"
        isLoggedIn={false}
      />
    );

    expect(screen.getByText('문제를 찾을 수 없어요.')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '문제 목록으로 가기' })
    ).toBeInTheDocument();
  });

  test('T-EDG-SLV-2 문제 API 가 500 이면 스켈레톤이 아니라 오류 문구와 "다시 시도" 를 보여준다(D10-02)', () => {
    const refetch = vi.fn();
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: { isAxiosError: true, response: { status: 500 } },
      refetch,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4006"
        isLoggedIn
      />
    );

    expect(screen.getByText('문제를 불러오지 못했어요.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  test('정상 문제는 기존처럼 선택지와 제출 버튼을 보여준다', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn={false}
      />
    );

    expect(screen.getByTestId('challenge-submit-button')).toBeInTheDocument();
    expect(screen.getByTestId('choice-option-0')).toBeInTheDocument();
  });

  // 풀이 순서 개정(mvp-e-v1.1.0-풀이화면-v2 시안, 회장 결정): 답 고르기를 문제 카드
  // 바로 아래 붙박이로 올렸다. 새 순서는 "문제 → 답 고르기(붙박이) → 손풀이 → 제출"이며,
  // 옛 계약 문구(fdd CD-E-01 "문제 → 손풀이 → 답 입력")는 아직 개정 전이다
  // (tasks/mvp-e-solve-build-2026-08-18.output 회수 항목 참조).
  test('풀이 순서는 문제 다음 답 고르기(붙박이), 그다음 손풀이다(회장 결정, 구 CD-E-01 문구 갱신 전)', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn={false}
      />
    );

    const choiceHeading = screen.getByText('답을 직접 선택해 주세요');
    const drawingHeading = screen.getByText('풀이 공간');
    expect(
      choiceHeading.compareDocumentPosition(drawingHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  test('비로그인 안내는 서버에 없는 30일 삭제도, 비회원이 못 하는 내리기도 말하지 않는다', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn={false}
      />
    );

    const notice = screen.getByTestId('solve-share-notice');
    expect(notice).toHaveTextContent(/로그인하고 .*제출하면/);
    expect(notice).not.toHaveTextContent('30일');
    expect(notice).not.toHaveTextContent('내릴 수');
  });

  test('획 0개 제출은 확인을 한 번 거친 뒤에만 정상 제출한다', async () => {
    const user = userEvent.setup();
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);
    solveMocks.startAttemptAsync.mockResolvedValue({ attemptId: 'attempt-0' });
    solveMocks.submitAnswerAsync.mockResolvedValue({
      isCorrect: true,
      correctAnswer: '1',
      passRate: 70,
      participantCount: 10,
    });

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn
      />
    );

    await user.click(screen.getByTestId('choice-option-0'));
    await user.click(screen.getByTestId('challenge-submit-button'));

    expect(
      screen.getByRole('alertdialog', { name: '손풀이 없이 제출할까요?' })
    ).toBeVisible();
    expect(solveMocks.startAttemptAsync).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: '손풀이 없이 제출' }));

    await waitFor(() => {
      expect(solveMocks.submitAnswerAsync).toHaveBeenCalledWith({
        attemptId: 'attempt-0',
        params: { selectedAnswer: '1' },
      });
    });
    expect(solveMocks.startAttemptAsync).toHaveBeenCalledTimes(1);
  });

  test('둘 다 제출한 도전 기록은 접힌 채 결과가 열렸다는 문구만 보여준다', async () => {
    const user = userEvent.setup();
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);
    solveMocks.invitePreview.mockReturnValue({
      data: {
        inviterName: '철수',
        opponentSolvedAt: '2026-08-21T12:00:00Z',
        sentAt: '2026-08-20T12:00:00Z',
        lockedFieldCount: 0,
        lockReason: null,
      },
    });
    solveMocks.challengeHistory.mockReturnValue({
      data: {
        attempts: [{ status: 'COMPLETED' }],
        reviews: [],
      },
    });

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn
      />
    );

    const collapsedStatus = screen.getByText('결과가 열렸습니다');
    expect(collapsedStatus).toBeVisible();
    expect(collapsedStatus.closest('button')).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.queryByText('보낸 시각')).not.toBeInTheDocument();

    await user.click(collapsedStatus);

    expect(screen.getByText('도전 기록 접기')).toBeVisible();
    expect(screen.getByText('보낸 시각')).toBeVisible();
  });

  test('손풀이 공유가 실패해도 결과를 저장하고 결과 화면 재시도 정보를 남긴다', async () => {
    const user = userEvent.setup();
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);
    solveMocks.startAttemptAsync.mockResolvedValue({ attemptId: 'attempt-1' });
    solveMocks.submitAnswerAsync.mockResolvedValue({
      isCorrect: true,
      correctAnswer: '1',
      passRate: 70,
      participantCount: 10,
    });
    solveMocks.uploadDrawingAsync.mockRejectedValue(
      new Error('presign failed')
    );

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn
      />
    );

    await user.click(screen.getByTestId('mock-draw-stroke'));
    await user.click(screen.getByTestId('choice-option-0'));
    await user.click(screen.getByTestId('challenge-submit-button'));

    await waitFor(() => {
      const raw = window.sessionStorage.getItem(
        `open-challenge-result:${CHALLENGE_ID}`
      );
      expect(raw).not.toBeNull();
      const stored = JSON.parse(raw ?? '{}') as {
        drawingShareFailure?: { strokes?: unknown[] };
      };
      expect(stored.drawingShareFailure?.strokes).toHaveLength(1);
    });
    expect(solveMocks.createReviewAsync).not.toHaveBeenCalled();
  });

  test('업로드 뒤 공유 생성 실패 시 숫자 미디어 ID를 재시도 정보에 보존한다', async () => {
    const user = userEvent.setup();
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);
    solveMocks.startAttemptAsync.mockResolvedValue({ attemptId: 'attempt-2' });
    solveMocks.submitAnswerAsync.mockResolvedValue({
      isCorrect: false,
      correctAnswer: '1',
      passRate: 70,
      participantCount: 10,
    });
    solveMocks.uploadDrawingAsync.mockResolvedValue({
      mediaId: 'media-uuid',
      mediaAssetId: 88,
    });
    solveMocks.createReviewAsync.mockRejectedValue(new Error('share failed'));

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn
      />
    );

    await user.click(screen.getByTestId('mock-draw-stroke'));
    await user.click(screen.getByTestId('choice-option-0'));
    await user.click(screen.getByTestId('challenge-submit-button'));

    await waitFor(() => {
      expect(solveMocks.createReviewAsync).toHaveBeenCalledWith({
        challengeId: CHALLENGE_ID,
        attemptId: 'attempt-2',
        solutionType: 'DRAWING',
        content: '',
        drawingImageMediaId: 88,
      });
    });
    const stored = JSON.parse(
      window.sessionStorage.getItem(`open-challenge-result:${CHALLENGE_ID}`) ??
        '{}'
    ) as { drawingShareFailure?: { mediaAssetId?: number } };
    expect(stored.drawingShareFailure?.mediaAssetId).toBe(88);
  });

  test('코치 첫 메시지와 답 제출이 겹쳐도 attempt 생성 요청은 하나를 공유한다', async () => {
    const user = userEvent.setup();
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);
    let resolveAttempt!: (value: { attemptId: string }) => void;
    solveMocks.startAttemptAsync.mockReturnValue(
      new Promise((resolve) => {
        resolveAttempt = resolve;
      })
    );
    solveMocks.submitAnswerAsync.mockResolvedValue({
      isCorrect: true,
      correctAnswer: '1',
      passRate: 70,
      participantCount: 10,
    });

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn
      />
    );

    // 편집 셸: AI 질문은 오른쪽 도구 줄의 런처를 눌러 연 창 안에 있다(시안 solve.html rrail)
    await user.click(screen.getByTestId('edit-rail-ai-ask'));
    await user.click(screen.getByTestId('mock-coach-ensure-attempt'));
    await user.click(screen.getByTestId('mock-draw-stroke'));
    await user.click(screen.getByTestId('choice-option-0'));
    await user.click(screen.getByTestId('challenge-submit-button'));

    expect(solveMocks.startAttemptAsync).toHaveBeenCalledTimes(1);
    resolveAttempt({ attemptId: 'shared-attempt' });

    await waitFor(() => {
      expect(solveMocks.submitAnswerAsync).toHaveBeenCalledWith({
        attemptId: 'shared-attempt',
        params: { selectedAnswer: '1' },
      });
    });
    expect(solveMocks.startAttemptAsync).toHaveBeenCalledTimes(1);
  });

  // 시안 v2 §회장 결정 2: 오답률·3~5등급 정답률·배점 배지. 값이 없으면 그 칩만 빠진다.
  test('통계 배지는 값이 있는 것만 보여주고 없는 항목은 뺀다', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: { ...baseChallenge, wrongAnswerRate: 41, points: 2 },
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn={false}
      />
    );

    expect(
      screen.getByTestId('challenge-stat-badge-wrong-rate')
    ).toHaveTextContent('오답률 41%');
    expect(screen.getByTestId('challenge-stat-badge-points')).toHaveTextContent(
      '배점 2점'
    );
    // passRate 를 안 준 문제 — 3~5등급 정답률 칩만 없고 나머지 둘은 그대로 보인다.
    expect(
      screen.queryByTestId('challenge-stat-badge-pass-rate')
    ).not.toBeInTheDocument();
  });

  test('통계 데이터가 전혀 없는 문제는 배지 자체를 렌더하지 않는다', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn={false}
      />
    );

    expect(
      screen.queryByTestId('challenge-stat-badge-wrong-rate')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('challenge-stat-badge-pass-rate')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('challenge-stat-badge-points')
    ).not.toBeInTheDocument();
  });

  // 시안 v2 §회장 결정 4: 집중 모드. 켜면 문제 본문을 기본 접어(FINDING-001) 자리를 만들고,
  // 끄기 버튼은 항상 보인다. 답 고르기·제출은 집중 모드와 무관하게 항상 남는다.
  test('집중 모드를 켜면 끄기 버튼으로 바뀌고 문제 본문이 기본 접힌다', async () => {
    const user = userEvent.setup();
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn={false}
      />
    );

    // 켜기 전: 문제 본문이 기본으로 펼쳐져 있다.
    expect(screen.getByText(baseChallenge.questionText)).toBeInTheDocument();
    expect(screen.queryByTestId('focus-mode-off-button')).toBeNull();

    await user.click(screen.getByTestId('focus-mode-on-button'));

    expect(screen.getByTestId('focus-mode-off-button')).toBeInTheDocument();
    expect(screen.queryByTestId('focus-mode-on-button')).toBeNull();
    // 문제 본문은 기본 접힘 — 답 고르기·제출은 여전히 있어야 한다.
    expect(
      screen.queryByText(baseChallenge.questionText)
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('choice-option-0')).toBeInTheDocument();
    expect(screen.getByTestId('challenge-submit-button')).toBeInTheDocument();

    // 끄기: 다시 칩으로 돌아온다.
    await user.click(screen.getByTestId('focus-mode-off-button'));
    expect(screen.getByTestId('focus-mode-on-button')).toBeInTheDocument();
  });

  test('집중 모드 켜짐 상태에서 Esc를 누르면 꺼진다', async () => {
    const user = userEvent.setup();
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn={false}
      />
    );

    await user.click(screen.getByTestId('focus-mode-on-button'));
    expect(screen.getByTestId('focus-mode-off-button')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(screen.getByTestId('focus-mode-on-button')).toBeInTheDocument();
  });

  test('T-RETRY-1 ?retry=1 로 들어오면 제출한 문제여도 풀이노트로 이동하지 않고 풀이 화면이 열린다', async () => {
    solveMocks.submittedNote.mockReturnValue({ isChecking: false, noteId: 88 });
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);
    const original = vi.mocked(useSearchParams).getMockImplementation();
    vi.mocked(useSearchParams).mockImplementation(
      () =>
        ({
          get: (key: string) => (key === 'retry' ? '1' : null),
        }) as never
    );
    await mockRouter.push(`/open-challenge/${CHALLENGE_ID}?retry=1`);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn
      />
    );

    try {
      expect(
        await screen.findByTestId('challenge-submit-button')
      ).toBeInTheDocument();
      expect(mockRouter.asPath).toBe(`/open-challenge/${CHALLENGE_ID}?retry=1`);
    } finally {
      if (original) vi.mocked(useSearchParams).mockImplementation(original);
    }
  });

  test('T-RETRY-2 retry 표시가 없으면 제출한 문제는 풀이노트로 이동한다', async () => {
    solveMocks.submittedNote.mockReturnValue({ isChecking: false, noteId: 88 });
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: baseChallenge,
      isLoading: false,
      isError: false,
    } as never);
    await mockRouter.push(`/open-challenge/${CHALLENGE_ID}`);

    renderWithProviders(
      <ChallengeSolveClient
        challengeId={CHALLENGE_ID}
        isLoggedIn
      />
    );

    await waitFor(() =>
      expect(mockRouter.asPath).toBe('/dashboard/student/solution-notes/88')
    );
  });
});

describe('자료를 아직 안 받은 상태와 오류를 나눈다', () => {
  beforeEach(() => {
    Object.values(solveMocks).forEach((mock) => mock.mockReset());
    solveMocks.invitePreview.mockReturnValue({ data: undefined });
    solveMocks.challengeHistory.mockReturnValue({ data: undefined });
    solveMocks.submittedNote.mockReturnValue({
      isChecking: false,
      noteId: null,
    });
  });
  afterEach(() => cleanup());

  const renderWhile = (restoring: boolean) => {
    // 서버 렌더·하이드레이션 중과 끈 조회의 결과가 같다: 자료 없음, isLoading false, 오류 아님.
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
    } as never);
    renderWithProviders(
      <IsRestoringProvider value={restoring}>
        <ChallengeSolveClient
          challengeId={CHALLENGE_ID}
          isLoggedIn
        />
      </IsRestoringProvider>
    );
  };

  test('T-SOLVE-LOAD-1 복원 중에는 "문제를 찾을 수 없어요" 대신 스켈레톤', () => {
    renderWhile(true);
    expect(screen.queryByTestId('solve-load-error')).not.toBeInTheDocument();
  });

  test('T-SOLVE-LOAD-2 복원이 끝났는데 자료가 없으면 스켈레톤에 갇히지 않는다', () => {
    renderWhile(false);
    expect(screen.getByTestId('solve-load-error')).toBeInTheDocument();
  });
});
