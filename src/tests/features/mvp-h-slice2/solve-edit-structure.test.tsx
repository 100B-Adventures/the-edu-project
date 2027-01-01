import { ChallengeSolveClient } from '@/features/open-challenge/components/solve/challenge-solve-client';
import {
  useChallengePairQuery,
  useOpenChallengeDetailQuery,
} from '@/features/open-challenge/hooks/use-open-challenge';
import { attachPhoto } from '@/tests/attach-photo';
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
const startAttempt = vi.hoisted(() => vi.fn());
// jsdom 에는 indexedDB 가 없다. 그리기판의 로컬 저장소 읽기·쓰기는 시험에서 비운다.
vi.mock('@/shared/components/drawing/model/drawing-storage', () => ({
  savePageStrokes: vi.fn(async () => undefined),
  loadPageStrokes: vi.fn(async () => []),
  saveCanvasHeight: vi.fn(async () => undefined),
  loadCanvasHeight: vi.fn(async () => undefined),
}));
const bottomToast = vi.hoisted(() => vi.fn());
const uploadPhoto = vi.hoisted(() => vi.fn());
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: bottomToast,
  dismissBottomToast: vi.fn(),
}));
vi.mock(
  '@/shared/components/drawing/model/upload-ink-photo',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/shared/components/drawing/model/upload-ink-photo')
    >()),
    uploadInkPhoto: uploadPhoto,
  })
);
const UPLOADED_PHOTO = {
  mediaId: 'media-1',
  ar: 0.75,
  naturalWidth: 1200,
  bytes: 1000,
  src: 'blob:preview',
};
const wallet = vi.hoisted(() => vi.fn());
vi.mock('@/features/point/hooks/use-point', () => ({
  useSolutionViewCostQuery: () => ({ data: undefined }),
  useMyPointWalletQuery: wallet,
}));
vi.mock('@/features/open-challenge/hooks/use-open-challenge', () => ({
  useOpenChallengeDetailQuery: vi.fn(),
  useCoachOpeningQuery: vi.fn(() => ({ data: undefined })),
  useChallengePairQuery: vi.fn(() => ({ data: undefined })),
  useMyOpenChallengeDetailQuery: vi.fn(() => ({ data: undefined })),
  useStartChallengeAttemptMutation: vi.fn(() => ({
    mutateAsync: startAttempt,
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
  useChallengeSolutionMutation: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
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
vi.mock('@/features/social', () => ({
  ChallengeShareButton: () => <button type="button">도전장 보내기</button>,
}));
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
  choices: ['1', '2', '3', '4', '5'],
};

/** DOM 순서로 a 가 b 보다 앞(위·왼쪽)인지 */
const before = (a: HTMLElement, b: HTMLElement) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('T-FRM day.solve 구조 표식 (S14 STRUCT day.solve, 시안 solve.html 칸 순서)', () => {
  beforeEach(() => {
    localStorage.clear();
    startAttempt.mockReset();
    uploadPhoto.mockReset();
    uploadPhoto.mockResolvedValue(UPLOADED_PHOTO);
    bottomToast.mockReset();
    wallet.mockReturnValue({ data: { balance: 1200 } });
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: challenge,
      isLoading: false,
      isError: false,
    } as never);
    vi.mocked(useChallengePairQuery).mockReturnValue({
      data: undefined,
    } as never);
  });
  afterEach(() => cleanup());

  test('짝 문제가 늦게 와도 누르고 있는 동안에는 종이 배치를 바꾸지 않는다(획 어긋남)', async () => {
    const view = () => (
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    const { rerender } = renderWithProviders(view());

    fireEvent(window, new MouseEvent('pointerdown', { bubbles: true }));
    vi.mocked(useChallengePairQuery).mockReturnValue({
      data: { partner: { ...challenge, id: 4168, questionNumber: 8 } },
    } as never);
    rerender(view());
    expect(screen.queryByTestId('solve-partner')).toBeNull();

    act(() => {
      window.dispatchEvent(new MouseEvent('pointerup'));
    });
    // 같은 떼기 이벤트를 필기판이 아직 처리하는 중일 수 있다: 이 순간에는 배치가 그대로여야 획 끝이 안 꺾인다.
    expect(screen.queryByTestId('solve-partner')).toBeNull();
    expect(await screen.findByTestId('solve-partner')).toBeInTheDocument();
  });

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
      container.querySelector('[role=tablist][aria-label="보기 전환"]')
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
      'edit-rrail',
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
    const rail = screen.getByTestId('edit-rrail');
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
    const rail = screen.getByTestId('edit-rrail');
    const order = [
      'edit-rail-condition',
      'edit-rail-concept-note',
      'edit-rail-ai-ask',
      'edit-rail-references',
    ].map((id) => within(rail).getByTestId(id));
    expect(before(order[0]!, order[1]!)).toBe(true);
    expect(before(order[1]!, order[2]!)).toBe(true);
    expect(before(order[2]!, order[3]!)).toBe(true);
    // 예전 풀이는 기록이 없으면 런처 자체가 없다
    expect(within(rail).queryByTestId('edit-rail-history')).toBeNull();
    // 아래 도구 줄에는 창 버튼이 없다
    const bottom = screen.getByTestId('edit-bottom-bar');
    expect(
      within(bottom).queryByRole('button', { name: '개념노트' })
    ).toBeNull();
  });

  test('조건해석 런처는 준비 중이라 비활성이고 눌러도 창이 열리지 않는다(paper-shell 부품 0)', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    const launcher = screen.getByTestId('edit-rail-condition');
    expect(launcher).toBeDisabled();
    expect(launcher).toHaveTextContent('준비 중');
    await user.click(launcher);
    expect(screen.queryByTestId('floating-condition')).toBeNull();
    expect(screen.queryByTestId('docked-condition')).toBeNull();
    expect(screen.getByTestId('solve-edit-page')).toBeVisible();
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

  test('머리 줄: 포인트 잔액 배지·타이머·전체 화면 버튼이 있고 배치 토글이 보기 전환 옆에 있다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    expect(screen.getByTestId('solve-points')).toHaveTextContent(
      '1,200 포인트'
    );
    const toggle = screen.getByTestId('solve-layout-toggle');
    const switcher = screen.getByTestId('edit-view-switch');
    expect(switcher.className).toContain('shell:order-1');
    expect(toggle.parentElement?.className).toContain('shell:order-2');
    expect(screen.getByTestId('solve-points').className).toContain(
      'shell:order-3'
    );
    expect(screen.getByTestId('solve-timer').className).toContain(
      'shell:order-4'
    );
    expect(
      screen.getByTestId('solve-fullscreen').parentElement?.className
    ).toContain('shell:order-5');
    await user.click(screen.getByRole('button', { name: '위아래 배치' }));
    expect(screen.getByTestId('solve-edit-body')).toHaveAttribute(
      'data-lay',
      'col'
    );
    // 시안 solve.html:519 머리에는 오독공 글자가 없다(사이드 메뉴가 이미 있다)
    expect(screen.queryByTestId('edit-shell-logo')).toBeNull();
  });

  test('A081·A082 반반에서 위아래로 나누면 한 줄로 쌓이고, 가운데 줄을 옮기면 보기 비율 대신 옮긴 비율이 열 너비가 된다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    await user.click(screen.getByRole('tab', { name: '반반' }));
    const body = screen.getByTestId('solve-edit-body');
    expect(body.className).toContain(
      'group-data-[view=split]/shell:grid-cols-[38fr_62fr]'
    );
    screen.getByTestId('solve-splitter').focus();
    await user.keyboard('{ArrowLeft}');
    expect(body.className).toContain('grid-cols-[3fr_7fr]');
    expect(body.className).not.toContain(
      'group-data-[view=split]/shell:grid-cols-[38fr_62fr]'
    );
    await user.click(screen.getByRole('button', { name: '위아래 배치' }));
    expect(body).toHaveAttribute('data-lay', 'col');
  });

  test('잔액을 못 읽으면 배지는 "– 포인트" 빈 상태다', () => {
    wallet.mockReturnValue({ data: undefined });
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    expect(screen.getByTestId('solve-points')).toHaveTextContent('– 포인트');
  });

  test('T-N3 전체 화면 버튼은 브라우저 전체 화면이 없어도 눌리고, 왼쪽 메뉴·위 막대를 걷는 표시를 켠다(시안 setFull)', () => {
    Object.defineProperty(document, 'fullscreenEnabled', {
      configurable: true,
      value: false,
    });
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    const button = screen.getByTestId('solve-fullscreen');
    expect(button).not.toBeDisabled();
    fireEvent.click(button);
    expect(document.documentElement.dataset.solveFull).toBe('true');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button);
    expect(document.documentElement.dataset.solveFull).toBeUndefined();
    Object.defineProperty(document, 'fullscreenEnabled', {
      configurable: true,
      value: true,
    });
  });

  test('해설 런처는 해설 비용 배지가 있고, 창을 열기만 해서는 시도(attempt)를 만들지 않는다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    const launcher = screen.getByTestId('edit-rail-explanation');
    expect(launcher).toHaveTextContent('30 EXP');
    await user.click(launcher);
    // 해설 런처 = 30 포인트 확인 창이 먼저 뜬다(시안 .exask). 확인 전에는 창도 시도도 없다.
    expect(screen.getByTestId('solution-ask-dialog')).toBeVisible();
    expect(screen.queryByTestId('docked-explanation')).not.toBeInTheDocument();
    expect(startAttempt).not.toHaveBeenCalled();
  });

  test('아래 막대에 펜·지우개·되돌리기가 있고 펜을 한 번 더 누르면 색·굵기 창이 열린다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    const bottom = screen.getByTestId('edit-bottom-bar');
    expect(within(bottom).getByTestId('edit-tool-pen')).toBeVisible();
    expect(within(bottom).getByTestId('edit-tool-eraser')).toBeVisible();
    expect(within(bottom).getByTestId('edit-tool-undo')).toBeDisabled();
    await user.click(within(bottom).getByTestId('edit-tool-eraser'));
    expect(within(bottom).getByTestId('edit-tool-eraser')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await user.click(within(bottom).getByTestId('edit-tool-pen'));
    await user.click(within(bottom).getByTestId('edit-tool-pen'));
    expect(screen.getByTestId('edit-pen-popover')).toBeVisible();
  });

  // jsdom 은 칸 크기를 0 으로 돌려줘 종이(사진을 놓는 자리)가 안 그려진다. 이 두 시험만 폭 800 으로 맞춘다.
  const stubPaperWidth = () => {
    const original = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'clientWidth'
    );
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get: () => 800,
    });
    return () => {
      if (original)
        Object.defineProperty(HTMLElement.prototype, 'clientWidth', original);
      else
        delete (HTMLElement.prototype as unknown as Record<string, unknown>)
          .clientWidth;
    };
  };

  test('TC-320-14 종이 풀이 사진을 고르면 바로 올라가 풀이 칸 위의 사진 개체로 붙고 골라진 채 빼기 메뉴가 뜬다', async () => {
    const restore = stubPaperWidth();
    const user = userEvent.setup();
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    await attachPhoto(user, new File(['x'], '풀이.png', { type: 'image/png' }));
    const photo = await screen.findByTestId('note-photo');
    expect(uploadPhoto).toHaveBeenCalledTimes(1);
    expect(uploadPhoto.mock.calls[0]?.[1]).toBe('SOLUTION_NOTE_PAPER');
    expect(
      within(screen.getByTestId('solution-drawing-surface')).getByTestId(
        'note-photo'
      )
    ).toBe(photo);
    expect(screen.queryByTestId('solve-photo-preview')).toBeNull();
    expect(screen.getByRole('button', { name: '빼기' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: '빼기' }));
    expect(screen.queryByTestId('note-photo')).toBeNull();
    expect(bottomToast).toHaveBeenCalledWith(
      '사진을 뺐어요',
      expect.objectContaining({
        action: expect.objectContaining({ label: '되돌리기' }),
      })
    );
    restore();
  });

  test('TC-320-14 거절: 사진 올리기가 실패하면 사진이 붙지 않고 "다시 시도" 알림이 뜨며, 다시 시도하면 붙는다(제출은 막히지 않는다)', async () => {
    const restore = stubPaperWidth();
    const user = userEvent.setup();
    uploadPhoto.mockRejectedValueOnce(new Error('presign failed'));
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    await user.click(screen.getByTestId('choice-option-0'));
    await attachPhoto(user, new File(['x'], '풀이.png', { type: 'image/png' }));
    await vi.waitFor(() =>
      expect(bottomToast).toHaveBeenCalledWith(
        '사진을 올리지 못했어요.',
        expect.objectContaining({
          action: expect.objectContaining({ label: '다시 시도' }),
        })
      )
    );
    expect(screen.queryByTestId('note-photo')).toBeNull();
    expect(screen.getByTestId('challenge-submit-button')).toBeEnabled();
    const retry = bottomToast.mock.calls.find(
      (call) => call[0] === '사진을 올리지 못했어요.'
    )?.[1] as { action: { onClick: () => void } };
    await act(async () => retry.action.onClick());
    expect(await screen.findByTestId('note-photo')).toBeVisible();
    expect(uploadPhoto).toHaveBeenCalledTimes(2);
    restore();
  });

  // 시안 solve.html:521·96~98: 처음 보기는 시험지형, 필기는 종이 전체 위에 덮이고 문제 머리는 그 위에서 눌러진다.
  test('S4-BODY-1 처음 보기는 시험지형이고 짝이 없으면 문제 하나를 종이 전체 폭에 두고 풀이 칸을 그 아래에 둔다', () => {
    localStorage.removeItem('odk.solve.view');
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    expect(screen.getByTestId('edit-shell-root')).toHaveAttribute(
      'data-view',
      'paper'
    );
    const pad = screen.getByTestId('solve-pad');
    expect(pad.className).not.toContain('absolute');
    // 빈 오른쪽 열을 남기지 않는다: 두 열 표식도, 가운데 세로선도 없다
    expect(bodyClasses()).not.toContain('shell:grid-cols-2');
    expect(screen.getByTestId('solve-problem').className).not.toContain(
      'shell:border-r-2'
    );
    expect(screen.queryByTestId('solve-partner')).toBeNull();
    expect(before(screen.getByTestId('solve-problem'), pad)).toBe(true);
  });

  /** class 를 낱개로 나눈다('group-data-[view=split]/shell:grid-cols-2' 같은 긴 이름이 부분 문자열로 걸리지 않게) */
  const bodyClasses = () =>
    screen.getByTestId('solve-edit-body').className.split(/\s+/);

  const PARTNER = {
    id: '4168',
    subject: '수학',
    topic: '이차방정식',
    questionNumber: 7,
    points: 3,
    questionText: '짝 문제 본문',
    questionImageUrl: null,
    choices: ['1', '2', '3', '4', '5'],
  };

  test('S4-PAIR-1 짝 문제가 있으면 한 장에 나란히 두 열이고, 짝은 보기 전용이라 누르면 그 문제로 간다', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: { ...challenge, questionNumber: 5 },
      isLoading: false,
      isError: false,
    } as never);
    vi.mocked(useChallengePairQuery).mockReturnValue({
      data: { setKind: 'EXAM_ROUND', partner: PARTNER },
    } as never);
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    expect(bodyClasses()).toContain('shell:grid-cols-2');
    const partner = screen.getByTestId('solve-partner');
    expect(within(partner).getByText('짝 문제 본문')).toBeVisible();
    // 짝 문제에는 답을 고르는 단추도 필기판도 없다(필기·제출은 문제마다 따로)
    expect(within(partner).queryByTestId('choice-option-0')).toBeNull();
    expect(partner.querySelector('canvas')).toBeNull();
    expect(screen.getByTestId('solve-pair-go')).toHaveAttribute(
      'href',
      '/open-challenge/4168'
    );
    // 5번(내 문제)이 왼쪽, 7번(짝)이 오른쪽. 풀이 칸은 내 문제 아래
    const problem = screen.getByTestId('solve-problem');
    expect(before(problem, partner)).toBe(true);
    expect(before(problem, screen.getByTestId('solve-pad'))).toBe(true);
    expect(before(screen.getByTestId('solve-pad'), partner)).toBe(true);
  });

  test('S4-PAIR-2 짝 번호가 내 번호보다 앞이면 짝이 왼쪽에 놓인다', () => {
    vi.mocked(useOpenChallengeDetailQuery).mockReturnValue({
      data: { ...challenge, questionNumber: 9 },
      isLoading: false,
      isError: false,
    } as never);
    vi.mocked(useChallengePairQuery).mockReturnValue({
      data: { setKind: 'PROGRAM_LESSON', partner: PARTNER },
    } as never);
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    expect(
      before(
        screen.getByTestId('solve-partner'),
        screen.getByTestId('solve-problem')
      )
    ).toBe(true);
  });

  // 시안 solve.html:521: 보기 전환 네 칸은 글자 탭이 아니라 아이콘 + 이름표
  test('S4-BODY-2 보기 전환은 아이콘 네 칸이고 이름은 접근성 이름으로 남는다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    const tabs = within(
      screen.getByRole('tablist', { name: '보기 전환' })
    ).getAllByRole('tab');
    expect(tabs.map((tab) => tab.getAttribute('aria-label'))).toEqual([
      '시험지형',
      '문제 크게',
      '반반',
      '풀이 크게',
    ]);
    expect(tabs[0]!).toHaveAttribute('aria-selected', 'true');
    expect(tabs[0]!).toHaveTextContent('');
    await user.click(tabs[2]!);
    expect(screen.getByTestId('edit-shell-root')).toHaveAttribute(
      'data-view',
      'split'
    );
  });

  // 시안 solve.html:560~572: 오른쪽 레일에 참고자료까지 일곱 칸(풀이에는 '문제' 제외 여섯)
  // 공개 안내는 시안에 없는 추가다(실명이 남에게 보여 미리 알린다, docs/build/off-prototype-additions.md).
  test('S4-BODY-3 오른쪽 레일에 참고자료가 있고 필기 칸 아래에는 손풀이 공개 안내 하나만 있다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    await user.click(screen.getByTestId('edit-rail-references'));
    expect(screen.getByTestId('solve-references')).toBeInTheDocument();
    const notices = screen.getAllByTestId('solve-share-notice');
    expect(notices).toHaveLength(1);
    expect(notices[0]!).toHaveTextContent(
      '이 손풀이는 이 문제를 푼 사람들에게 내 이름과 함께 보여요.'
    );
    // 안내는 풀이 칸 안에 있으므로 칸이 아니라 그 안의 필기판과 비교해야 위치가 확인된다.
    const surface = screen
      .getByTestId('solve-pad')
      .querySelector('[data-drawing-surface]');
    expect(surface).not.toBeNull();
    expect(surface!.compareDocumentPosition(notices[0]!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  });

  // 시안 solve.html:556: 아래 도구 줄에 펜·지우개·되돌리기·사진 올리기와 풀이 제출이 같이 있다
  test('S4-BODY-4 아래 도구 줄에 도구와 제출이 있고 화면 아래에 붙는다', () => {
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );
    const bar = screen.getByTestId('edit-bottom-bar');
    expect(bar.className).toContain('sticky');
    expect(bar.className).toContain('bottom-0');
    expect(within(bar).getByTestId('edit-tool-pen')).toBeInTheDocument();
    expect(within(bar).getByTestId('edit-photo-button')).toBeInTheDocument();
    expect(
      within(bar).getByTestId('challenge-submit-button')
    ).toBeInTheDocument();
  });

  test('S8-390 시안 줄: 2행 머리·떠 있는 레일·한 줄 선택지·2단 아래 막대이며 데스크톱 시험지 안내는 세로선을 피한다', async () => {
    renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn
      />
    );

    const header = screen.getByTestId('edit-shell-header');
    // 시안 solve.html:156~160 .hd: 줄바꿈 머리. 1줄 뒤로·제목·포인트 / 2줄 타이머·단추 / 마지막 줄 보기 전환 전체 폭.
    // 칸 번호로 박지 않고 흐름 순서로 둔다(칸이 좁아져도 서로 겹치지 않는다).
    expect(header.className.split(/\s+/)).toContain('max-shell:flex-wrap');
    expect(header.className).not.toContain('max-shell:grid');
    expect(screen.getByTestId('solve-points').className).toContain(
      'max-shell:order-2'
    );
    expect(screen.getByTestId('solve-timer').className).toContain(
      'max-shell:order-4'
    );
    expect(screen.getByTestId('edit-view-switch').className).toContain(
      'max-shell:order-6'
    );
    // 시안 390 그림(day.solve): 타이머·초점 단추·보기 전환이 한 줄(보기 전환이 남은 폭을 채운다).
    expect(screen.getByTestId('edit-view-switch').className).toContain(
      'max-shell:flex-1'
    );

    // '…' 더보기 없이 배치·전체 화면 단추가 머리 첫 줄에 바로 있다(승인 시나리오 UF-23 이 390 에서 누른다)
    expect(screen.getByTestId('solve-layout-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('solve-fullscreen')).toBeInTheDocument();
    // 시안 solve 머리줄에는 도전장 보내기 버튼이 없다(DD-08). 더보기에는 배치·전체 화면만 둔다.
    expect(
      screen.queryByRole('button', { name: '도전장 보내기' })
    ).not.toBeInTheDocument();

    const rail = screen.getByTestId('edit-rrail');
    // 화면에 고정하지 않고 본문 줄 안에 붙어 다닌다(막대를 넘어 내려가지 않게).
    expect(rail.className).toContain('max-shell:sticky');
    expect(rail.className).toContain('max-shell:top-auto');
    expect(rail.parentElement?.className).toContain('max-shell:absolute');
    // 고정 8.25rem 이 아니라 아래 막대 높이 위에 앉는다(#916: 제출 뒤 세 줄 막대의 사진 단추를 덮던 것).
    expect(rail.className).toContain(
      'max-shell:bottom-[calc(var(--edit-bar-h,7.75rem)+env(safe-area-inset-bottom)+0.5rem)]'
    );

    // 시안 .cho: 보기 다섯이 한 줄(① ~ ⑤ 가로 배치)
    expect(screen.getByTestId('choice-list').className).toContain(
      'justify-between'
    );
    expect(screen.getAllByTestId(/choice-option-/)).toHaveLength(5);

    const bottom = screen.getByTestId('edit-bottom-bar');
    expect(bottom.className).toContain('bottom-0');
    expect(screen.getByTestId('challenge-submit-button').className).toContain(
      'max-shell:w-full'
    );
    expect(screen.getByTestId('solve-selected-answer').className).not.toMatch(
      /(^|\s)truncate(\s|$)/
    );

    // 시험지형: 필기 칸은 종이의 오른쪽 열이고 종이 바탕 위에 쓰므로 필기판 자체의 테두리·바탕은 걷는다
    expect(screen.getByTestId('solve-pad').className).toContain(
      '[&_[data-drawing-surface]]:bg-transparent'
    );
  });

  test('비회원은 편집 셸 없이 기존 풀이 화면(v2)이다', () => {
    const { container } = renderWithProviders(
      <ChallengeSolveClient
        challengeId="4167"
        isLoggedIn={false}
      />
    );
    expect(container.querySelector('[data-view]')).toBeNull();
    expect(screen.queryByTestId('edit-rrail')).toBeNull();
    expect(screen.getByTestId('focus-mode-on-button')).toBeInTheDocument();
  });
});
