import { conceptNoteCommentRepository } from '@/entities/concept-note-comment';
import { repository } from '@/entities/open-challenge';
import { EditShellActionsContext } from '@/features/edit-shell/model/shell-actions';
import { useSolutionViewCostQuery } from '@/features/point/hooks/use-point';
import { useMemberStore } from '@/store';
import { renderWithProviders } from '@/tests/utils';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { AiCoachPanel } from './ai-coach-panel';

const coachMocks = vi.hoisted(() => ({
  ensureAttempt: vi.fn(),
  createSessionAsync: vi.fn(),
  sendMessage: vi.fn(),
  abandonSessionAsync: vi.fn(),
  updatePreferenceAsync: vi.fn(),
  uploadDrawing: vi.fn(),
}));

vi.mock('../../hooks/use-open-challenge', () => ({
  useAiCoachingPreferenceEnumsQuery: vi.fn(() => ({ data: undefined })),
  useMyAiCoachingPreferenceQuery: vi.fn(() => ({
    data: null,
    isFetched: true,
    isError: false,
  })),
  useUpdateMyAiCoachingPreferenceMutation: vi.fn(() => ({
    mutateAsync: coachMocks.updatePreferenceAsync,
    isPending: false,
  })),
  useCreateAiCoachingSessionMutation: vi.fn(() => ({
    mutateAsync: coachMocks.createSessionAsync,
    isPending: false,
  })),
  useSendAiCoachingMessageMutation: vi.fn(() => ({
    mutate: coachMocks.sendMessage,
    isPending: false,
  })),
  useAbandonAiCoachingSessionMutation: vi.fn(() => ({
    mutateAsync: coachMocks.abandonSessionAsync,
    isPending: false,
  })),
  useChallengeSolutionMutation: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
  useGuestCoachMessageMutation: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
}));

vi.mock('@/features/point/hooks/use-point', () => ({
  useSolutionViewCostQuery: vi.fn(() => ({
    data: { free: true, cost: 0 },
  })),
}));

vi.mock('@/shared/components/drawing', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/shared/components/drawing')>();
  return {
    ...actual,
    useDrawingUpload: vi.fn(() => ({
      uploadDrawingAsync: coachMocks.uploadDrawing,
      isUploading: false,
    })),
  };
});

vi.mock('@/shared/lib/analytics', () => ({
  trackOcCoachUse: vi.fn(),
  trackOcSolutionView: vi.fn(),
}));

describe('AiCoachPanel 지연 대화 시작', () => {
  beforeEach(() => {
    // Each render captures a fresh mutation function. If a timed-out test still
    // has pending async work, its calls cannot leak into the next test's counts.
    coachMocks.ensureAttempt = vi.fn().mockResolvedValue('attempt-1');
    coachMocks.createSessionAsync = vi.fn().mockResolvedValue({
      sessionId: 'session-1',
      status: 'WAITING_ANSWER',
    });
    coachMocks.abandonSessionAsync = vi.fn();
    coachMocks.updatePreferenceAsync = vi.fn();
    coachMocks.uploadDrawing = vi
      .fn()
      .mockResolvedValue({ mediaId: 'solution-media-1' });
    coachMocks.sendMessage = vi.fn().mockImplementation(
      (
        _payload: unknown,
        options?: {
          onSuccess?: (response: {
            reply: string;
            progressionStep: number;
            status: 'WAITING_ANSWER';
          }) => void;
        }
      ) => {
        options?.onSuccess?.({
          reply: '개념부터 짚어볼게요.',
          progressionStep: 1,
          status: 'WAITING_ANSWER',
        });
      }
    );
    vi.spyOn(repository, 'getAiCoachingMessages').mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  // Regression: REL-E-CORE-PATH-01. 화면 진입 시 자동 세션 생성이 답 제출과
  // 경합해 완료된 attempt에 세션을 만들며 오류 토스트를 노출했다.
  test('첫 사용자 메시지 전에는 attempt와 세션을 만들지 않는다', async () => {
    const onMessageSent = vi.fn();

    renderWithProviders(
      <AiCoachPanel
        challengeId="42"
        attemptId={null}
        isLoggedIn
        openingMessage="어디서 막혔는지 말해 줘."
        ensureAttempt={coachMocks.ensureAttempt}
        onSessionChange={vi.fn()}
        onMessageSent={onMessageSent}
      />
    );

    expect(
      screen.queryByTestId('ai-coach-start-button')
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('ai-coach-message-input')).toBeInTheDocument();
    expect(
      await screen.findByText('어디서 막혔는지 말해 줘.')
    ).toBeInTheDocument();
    expect(coachMocks.ensureAttempt).not.toHaveBeenCalled();
    expect(coachMocks.createSessionAsync).not.toHaveBeenCalled();
    expect(coachMocks.sendMessage).not.toHaveBeenCalled();
    expect(coachMocks.updatePreferenceAsync).not.toHaveBeenCalled();

    fireEvent.change(screen.getByTestId('ai-coach-message-input'), {
      target: { value: '경우의 수를 모르겠어' },
    });
    fireEvent.click(screen.getByTestId('ai-coach-send-button'));

    await waitFor(() => {
      expect(coachMocks.ensureAttempt).toHaveBeenCalledTimes(1);
      expect(coachMocks.createSessionAsync).toHaveBeenCalledWith({
        challengeAttemptId: 'attempt-1',
      });
      expect(coachMocks.sendMessage).toHaveBeenCalledWith(
        {
          sessionId: 'session-1',
          params: expect.objectContaining({
            message: '경우의 수를 모르겠어',
            intent: 'chat',
          }),
        },
        expect.objectContaining({ onSuccess: expect.any(Function) })
      );
    });
    expect(onMessageSent).toHaveBeenCalledTimes(1);
  });

  // S4 인수: 답을 못 받아도 안전한 문구로 끝나고 같은 문장을 다시 보낼 수 있다.
  test('S4-AC3 답장 실패 시 안전한 안내를 보이고 쓴 문장을 입력창에 되돌린다', async () => {
    coachMocks.sendMessage = vi
      .fn()
      .mockImplementation(
        (_payload: unknown, options?: { onError?: () => void }) => {
          options?.onError?.();
        }
      );
    renderWithProviders(
      <AiCoachPanel
        challengeId="42"
        attemptId={null}
        isLoggedIn
        ensureAttempt={coachMocks.ensureAttempt}
      />
    );
    const input = screen.getByTestId('ai-coach-message-input');
    fireEvent.change(input, { target: { value: '첫 단계가 궁금해' } });
    fireEvent.click(screen.getByTestId('ai-coach-send-button'));

    expect(
      await screen.findByText(/AI 코치 응답을 불러오지 못했어요/)
    ).toBeVisible();
    expect(input).toHaveValue('첫 단계가 궁금해');
  });

  test('S4-AC1 빠른 질문 칩 "힌트 하나만" 은 hint 의도로 전송한다', async () => {
    renderWithProviders(
      <AiCoachPanel
        challengeId="42"
        attemptId={null}
        isLoggedIn
        ensureAttempt={coachMocks.ensureAttempt}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '힌트 하나만' }));

    await waitFor(() => {
      expect(coachMocks.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          params: expect.objectContaining({ intent: 'hint' }),
        }),
        expect.anything()
      );
    });
  });

  // 시안 solve.html 727 줄 ask(): 세 번째 칩은 답과 함께 개념노트 창을 연다.
  test('S4-AC6 빠른 질문 칩 "비슷한 개념노트 찾아줘" 는 질문을 보내고 개념노트 창을 연다', async () => {
    const openPanel = vi.fn();
    renderWithProviders(
      <EditShellActionsContext.Provider
        value={{
          openPanel,
          closePanel: vi.fn(),
          dockPanel: vi.fn(),
          view: 'split',
          full: false,
          setFull: vi.fn(),
          focus: false,
          setFocus: vi.fn(),
        }}
      >
        <AiCoachPanel
          challengeId="42"
          attemptId={null}
          isLoggedIn
          ensureAttempt={coachMocks.ensureAttempt}
        />
      </EditShellActionsContext.Provider>
    );
    fireEvent.click(
      screen.getByRole('button', { name: '비슷한 개념노트 찾아줘' })
    );

    expect(openPanel).toHaveBeenCalledWith('concept-note');
    await waitFor(() => {
      expect(coachMocks.sendMessage).toHaveBeenCalled();
    });
  });

  test('S4-AC7 서버가 COACHING 상태로 답해도 입력창과 칩은 잠기지 않는다', async () => {
    coachMocks.sendMessage = vi.fn().mockImplementation(
      (
        _payload: unknown,
        options?: {
          onSuccess?: (response: {
            reply: string;
            progressionStep: number;
            status: 'COACHING';
          }) => void;
        }
      ) => {
        options?.onSuccess?.({
          reply: '이어서 해 볼까요?',
          progressionStep: 1,
          status: 'COACHING',
        });
      }
    );
    renderWithProviders(
      <AiCoachPanel
        challengeId="42"
        attemptId={null}
        isLoggedIn
        ensureAttempt={coachMocks.ensureAttempt}
      />
    );
    const input = screen.getByTestId('ai-coach-message-input');
    fireEvent.change(input, { target: { value: '다음은요?' } });
    fireEvent.click(screen.getByTestId('ai-coach-send-button'));

    expect(await screen.findByText('이어서 해 볼까요?')).toBeVisible();
    expect(input).not.toBeDisabled();
    expect(screen.getByRole('button', { name: '힌트 하나만' })).toBeEnabled();
  });

  test('첫 session 생성 실패 시 입력을 보존하고 같은 문장으로 재시도한다', async () => {
    coachMocks.createSessionAsync.mockRejectedValueOnce(
      new Error('temporary session create failure')
    );
    renderWithProviders(
      <AiCoachPanel
        challengeId="42"
        attemptId={null}
        isLoggedIn
        ensureAttempt={coachMocks.ensureAttempt}
      />
    );
    const input = screen.getByTestId('ai-coach-message-input');
    fireEvent.change(input, {
      target: { value: '경우의 수를 모르겠어' },
    });
    fireEvent.click(screen.getByTestId('ai-coach-send-button'));

    await waitFor(() => {
      expect(coachMocks.createSessionAsync).toHaveBeenCalledTimes(1);
    });
    expect(input).toHaveValue('경우의 수를 모르겠어');
    expect(coachMocks.sendMessage).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('ai-coach-send-button'));

    await waitFor(() => {
      expect(coachMocks.createSessionAsync).toHaveBeenCalledTimes(2);
      expect(coachMocks.sendMessage).toHaveBeenCalledWith(
        {
          sessionId: 'session-1',
          params: expect.objectContaining({
            message: '경우의 수를 모르겠어',
          }),
        },
        expect.objectContaining({ onSuccess: expect.any(Function) })
      );
      expect(input).toHaveValue('');
    });
  });

  test('기존 attempt는 첫 메시지에 세션을 이어 열고 지난 대화를 복원한다', async () => {
    vi.mocked(repository.getAiCoachingMessages).mockResolvedValue([
      {
        role: 'ASSISTANT',
        content: '어느 부분부터 세어 볼까?',
        progressionStep: 1,
      },
      {
        role: 'STUDENT',
        content: '16가지까지는 세었어',
      },
    ]);

    renderWithProviders(
      <AiCoachPanel
        challengeId="42"
        attemptId="attempt-1"
        isLoggedIn
        ensureAttempt={coachMocks.ensureAttempt}
      />
    );

    expect(coachMocks.createSessionAsync).not.toHaveBeenCalled();

    fireEvent.change(screen.getByTestId('ai-coach-message-input'), {
      target: { value: '그다음은 어떻게 세어?' },
    });
    fireEvent.click(screen.getByTestId('ai-coach-send-button'));

    expect(
      await screen.findByText('어느 부분부터 세어 볼까?')
    ).toBeInTheDocument();
    expect(screen.getByText('16가지까지는 세었어')).toBeInTheDocument();
    expect(coachMocks.createSessionAsync).toHaveBeenCalledWith({
      challengeAttemptId: 'attempt-1',
    });
    expect(coachMocks.ensureAttempt).not.toHaveBeenCalled();
  });

  test('[PW-201-C01 정상] 손글씨가 있으면 업로드 mediaId를 AI 메시지에 싣고 응답을 그린다', async () => {
    renderWithProviders(
      <AiCoachPanel
        challengeId="42"
        attemptId={null}
        isLoggedIn
        ensureAttempt={coachMocks.ensureAttempt}
        drawingStrokes={[
          {
            id: 'stroke-1',
            pageNumber: 0,
            points: [
              { x: 0.1, y: 0.1, pressure: 0.5 },
              { x: 0.8, y: 0.8, pressure: 0.5 },
            ],
            color: '#1a1a1a',
            size: 5,
            tool: 'pen',
            layoutWidth: 640,
            layoutHeight: 440,
          },
        ]}
      />
    );

    fireEvent.change(screen.getByTestId('ai-coach-message-input'), {
      target: { value: '이 문제 힌트 줘' },
    });
    fireEvent.click(screen.getByTestId('ai-coach-send-button'));

    await waitFor(() => {
      expect(coachMocks.uploadDrawing).toHaveBeenCalledTimes(1);
      expect(coachMocks.sendMessage).toHaveBeenCalledWith(
        {
          sessionId: 'session-1',
          params: expect.objectContaining({
            message: '이 문제 힌트 줘',
            studentSolutionImageMediaId: 'solution-media-1',
          }),
        },
        expect.objectContaining({ onSuccess: expect.any(Function) })
      );
    });
    expect(await screen.findByText('개념부터 짚어볼게요.')).toBeVisible();
  });

  test('[PW-201-C01 거절] 손글씨 업로드 실패 시 AI 전송을 막고 명시적 스킵 뒤에만 보낸다', async () => {
    coachMocks.uploadDrawing.mockRejectedValueOnce(new Error('upload failed'));
    renderWithProviders(
      <AiCoachPanel
        challengeId="42"
        attemptId={null}
        isLoggedIn
        ensureAttempt={coachMocks.ensureAttempt}
        drawingStrokes={[
          {
            id: 'stroke-1',
            pageNumber: 0,
            points: [
              { x: 0.1, y: 0.1, pressure: 0.5 },
              { x: 0.8, y: 0.8, pressure: 0.5 },
            ],
            color: '#1a1a1a',
            size: 5,
            tool: 'pen',
            layoutWidth: 640,
            layoutHeight: 440,
          },
        ]}
      />
    );

    fireEvent.change(screen.getByTestId('ai-coach-message-input'), {
      target: { value: '이 문제 힌트 줘' },
    });
    fireEvent.click(screen.getByTestId('ai-coach-send-button'));

    expect(
      await screen.findByTestId('ai-coach-send-without-image-button')
    ).toBeVisible();
    expect(coachMocks.sendMessage).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('ai-coach-send-without-image-button'));
    await waitFor(() =>
      expect(coachMocks.sendMessage).toHaveBeenCalledTimes(1)
    );
    expect(
      coachMocks.sendMessage.mock.calls[0]?.[0].params
        .studentSolutionImageMediaId
    ).toBeUndefined();
  });
});

describe('AiCoachPanel 해설 값 안내', () => {
  afterEach(cleanup);

  test('백지 세션이면 30 으로 안내한다(비용 조회에 문제와 시도를 넘긴다)', () => {
    // 서버는 대상을 받아야 백지 세션을 알고 30 을 말한다. 대상이 없으면 계정 기준 '무료'다.
    vi.mocked(useSolutionViewCostQuery).mockImplementation(
      (options) =>
        ({
          data:
            options?.challengeId === 42
              ? { free: false, cost: 30 }
              : { free: true, cost: 0 },
        }) as ReturnType<typeof useSolutionViewCostQuery>
    );

    renderWithProviders(
      <AiCoachPanel
        challengeId="42"
        attemptId="7"
        isLoggedIn
        openingMessage="어디서 막혔는지 말해 줘."
        ensureAttempt={coachMocks.ensureAttempt}
        onSessionChange={vi.fn()}
        onMessageSent={vi.fn()}
      />
    );

    expect(
      screen.getByRole('button', { name: /정답 해설 보기 \(−30 포인트\)/ })
    ).toBeInTheDocument();
    expect(useSolutionViewCostQuery).toHaveBeenCalledWith(
      expect.objectContaining({ attemptId: '7', challengeId: 42 })
    );
  });
});

describe('mvph 디자인 QA F5: 해설이 무료인 화면의 AI 질문 창', () => {
  afterEach(() => cleanup());

  test('값을 적지 않고, 누르면 무료 해설 창을 연다(30 포인트 확인 창 없음)', () => {
    const openPanel = vi.fn();
    renderWithProviders(
      <EditShellActionsContext.Provider value={{ openPanel } as never}>
        <AiCoachPanel
          challengeId="1"
          attemptId="attempt-1"
          isLoggedIn
          ensureAttempt={() => Promise.resolve('attempt-1')}
          solutionPanelId="explanation"
        />
      </EditShellActionsContext.Provider>
    );
    const button = screen.getByRole('button', { name: '정답 해설 보기' });
    expect(button.textContent).not.toContain('포인트');
    fireEvent.click(button);
    expect(openPanel).toHaveBeenCalledWith('explanation');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('AiCoachPanel AI 전송 안내 줄', () => {
  // 안내의 전제: AI 처리에 동의한 학생. 꺼짐·선생님은 ai-send-notice.test 가 본다.
  beforeEach(() => {
    useMemberStore.getState().setMember({
      id: 1,
      email: 'a@example.com',
      name: 'a',
      role: 'ROLE_STUDENT',
    });
    vi.spyOn(conceptNoteCommentRepository, 'getAiConsent').mockResolvedValue({
      granted: true,
    });
  });
  afterEach(() => {
    cleanup();
    useMemberStore.setState({ member: null });
    vi.restoreAllMocks();
  });

  const panel = (props: Partial<Parameters<typeof AiCoachPanel>[0]> = {}) =>
    renderWithProviders(
      <AiCoachPanel
        challengeId="42"
        attemptId={null}
        isLoggedIn
        openingMessage="어디서 막혔는지 말해 줘."
        ensureAttempt={coachMocks.ensureAttempt}
        onSessionChange={vi.fn()}
        {...props}
      />
    );

  test('필기가 없으면 질문만 보낸다고 알린다', async () => {
    panel();
    expect(await screen.findByText('질문을 AI에 보내요.')).toBeInTheDocument();
    expect(screen.queryByText(/풀이 필기를 AI에/)).toBeNull();
  });

  test('필기가 있으면 질문과 필기를 보낸다고 알린다', async () => {
    panel({ drawingStrokes: [{}] as never });
    expect(
      await screen.findByText('질문과 지금 풀이 필기를 AI에 보내요.')
    ).toBeInTheDocument();
  });

  test('비회원 코치는 입력한 내용을 보낸다고 알린다', () => {
    panel({ isLoggedIn: false, hasGuestSession: true });
    expect(screen.getByText('입력한 내용을 AI에 보내요.')).toBeInTheDocument();
  });
});
