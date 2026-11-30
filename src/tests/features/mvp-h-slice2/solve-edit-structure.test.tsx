import { ChallengeSolveClient } from '@/features/open-challenge/components/solve/challenge-solve-client';
import { useOpenChallengeDetailQuery } from '@/features/open-challenge/hooks/use-open-challenge';
import { renderWithProviders } from '@/tests/utils';
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/features/open-challenge/hooks/use-open-challenge', () => ({
  useOpenChallengeDetailQuery: vi.fn(),
  useCoachOpeningQuery: vi.fn(() => ({ data: undefined })),
  useMyOpenChallengeDetailQuery: vi.fn(() => ({ data: undefined })),
  useStartChallengeAttemptMutation: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
  })),
  useSubmitChallengeAnswerMutation: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
  })),
  useGuestGradeChallengeMutation: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
  })),
  useCreateChallengeReviewMutation: vi.fn(() => ({ mutateAsync: vi.fn() })),
  useFinishAiCoachingSessionMutation: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
  })),
}));
vi.mock('@/features/social/hooks', () => ({
  usePublicInvitePreviewQuery: vi.fn(() => ({ data: undefined })),
  useClaimGuestSessionMutation: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
}));
vi.mock('@/features/social', () => ({ ChallengeShareButton: () => null }));
vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));
vi.mock('@/features/open-challenge/components/solve/ai-coach-panel', () => ({
  AiCoachPanel: () => <div>AI 질문 내용</div>,
}));
vi.mock('@/shared/lib/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/analytics')>()),
  trackOcStart: vi.fn(),
  trackOcSubmit: vi.fn(),
}));

const challenge = {
  id: 4167,
  subject: '수학',
  topic: '이차방정식',
  questionText: '다음 문제를 풀어보세요.',
  questionImageUrl: null,
  choices: ['1', '2', '3', '4'],
};

/** DOM 순서로 a 가 b 보다 앞(위·왼쪽)인지 */
const before = (a: HTMLElement, b: HTMLElement) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('T-FRM day.solve 구조 표식 (S14 STRUCT day.solve, 시안 solve.html 칸 순서)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: challenge,
      isLoading: false,
      isError: false,
    } as never);
  });
  afterEach(() => cleanup());

  test('로그인 학생은 편집 셸 표식 네 개가 전부 있다', () => {
    const { container } = renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    // S14.mjs STRUCT day.solve 의 선택자와 같은 것
    expect(container.querySelector('[data-view]')).not.toBeNull();
    expect(
      container.querySelector('[role=tablist][aria-label="편집 보기"]')
    ).not.toBeNull();
    expect(
      container.querySelector('nav[aria-label="편집 도구"]')
    ).not.toBeNull();
    expect(
      container.querySelector('aside[aria-label="참고 칸"]')
    ).not.toBeNull();
    // FDD §19.10 testid 레지스트리
    for (const id of [
      'edit-shell-root',
      'edit-view-switch',
      'edit-bottom-bar',
      'edit-rail',
    ]) {
      expect(screen.getByTestId(id)).toBeInTheDocument();
    }
  });

  test('시안 칸 순서: 머리(제목·보기 전환·타이머) → 문제 | 풀이 → 아래 막대, 오른쪽 줄은 맨 뒤', () => {
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    const title = screen.getByRole('heading', { name: '문제 풀이' });
    const switcher = screen.getByTestId('edit-view-switch');
    const timer = screen.getByTestId('solve-timer');
    const problem = screen.getByTestId('solve-problem');
    const pad = screen.getByTestId('solve-pad');
    const bottom = screen.getByTestId('edit-bottom-bar');
    const rail = screen.getByTestId('edit-rail');
    expect(before(title, switcher)).toBe(true);
    expect(before(switcher, timer)).toBe(true);
    expect(before(timer, problem)).toBe(true);
    expect(before(problem, pad)).toBe(true);
    expect(before(pad, rail)).toBe(true);
    expect(before(rail, bottom)).toBe(true);
    expect(within(bottom).getByTestId('challenge-submit-button')).toBeVisible();
    expect(within(bottom).getByTestId('solve-selected-answer')).toBeVisible();
  });

  test('오른쪽 줄 런처는 시안 순서이고 해당 창이 있는 것만 있다(죽은 버튼 0)', () => {
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    const rail = screen.getByTestId('edit-rail');
    const order = [
      'edit-rail-condition',
      'edit-rail-concept-note',
      'edit-rail-ai-ask',
    ].map((id) => within(rail).getByTestId(id));
    expect(before(order[0]!, order[1]!)).toBe(true);
    expect(before(order[1]!, order[2]!)).toBe(true);
    // 예전 풀이는 기록이 없으면 런처 자체가 없다
    expect(within(rail).queryByTestId('edit-rail-history')).toBeNull();
    // 아래 도구 줄에는 창 버튼이 없다
    const bottom = screen.getByTestId('edit-bottom-bar');
    expect(
      within(bottom).queryByRole('button', { name: '개념노트' })
    ).toBeNull();
  });

  test('조건해석 런처를 누르면 준비 중 한 장만 열리고 입력 칸은 없다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    await user.click(screen.getByTestId('edit-rail-condition'));
    const docked = screen.getByTestId('docked-condition');
    expect(within(docked).getByText('조건해석은 준비 중이에요')).toBeVisible();
    expect(within(docked).queryByRole('textbox')).toBeNull();
  });

  test('E-SLV-2 문제 이미지를 못 불러오면 안내와 다시 버튼이 뜨고 필기 칸은 그대로다', async () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: { ...challenge, questionImageUrl: 'https://example.test/q.png' },
      isLoading: false,
      isError: false,
    } as never);
    const user = userEvent.setup();
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    fireEvent.error(screen.getByAltText('이차방정식 문제 이미지'));
    const card = screen.getByTestId('solve-question-image-error');
    expect(
      within(card).getByText('문제 이미지를 불러오지 못했어요')
    ).toBeVisible();
    expect(screen.getByTestId('solve-pad')).toBeVisible();
    await user.click(within(card).getByRole('button', { name: '다시' }));
    expect(screen.queryByTestId('solve-question-image-error')).toBeNull();
    expect(screen.getByAltText('이차방정식 문제 이미지')).toBeInTheDocument();
  });

  test('E-SLV-1 인터넷이 끊기면 안내 띠가 뜨고 제출 버튼은 연결되면 제출로 바뀐다', () => {
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    expect(screen.queryByTestId('solve-offline-banner')).toBeNull();
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByTestId('solve-offline-banner')).toHaveTextContent(
      '필기는 이 기기에 저장되고 타이머는 계속 가요'
    );
    expect(screen.getByTestId('challenge-submit-button')).toHaveTextContent(
      '연결되면 제출'
    );
    expect(screen.getByTestId('challenge-submit-button')).toBeDisabled();
    spy.mockRestore();
  });

  test('비회원은 편집 셸 없이 기존 풀이 화면(v2)이다', () => {
    const { container } = renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn={false}
      />
    );
    expect(container.querySelector('[data-view]')).toBeNull();
    expect(screen.queryByTestId('edit-rail')).toBeNull();
    expect(screen.getByTestId('focus-mode-on-button')).toBeInTheDocument();
  });
});
