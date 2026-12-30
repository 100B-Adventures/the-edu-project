import { TutorialGuide } from '@/features/tutorial/components/tutorial-guide';
import {
  TUTORIAL_STEPS,
  currentTutorialStep,
} from '@/features/tutorial/model/steps';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  complete: vi.fn(),
  skip: vi.fn(),
  quit: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  wrongAnswers: vi.fn(),
}));

vi.mock('@/entities/wrong-answer', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/entities/wrong-answer')>();
  return {
    ...real,
    repository: { ...real.repository, getWrongAnswers: mocks.wrongAnswers },
  };
});

const nav = vi.hoisted(() => ({ path: '/dashboard/student', push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.path,
  useRouter: () => ({ push: nav.push }),
}));
vi.mock('@/features/tutorial/api/tutorial.repository', () => ({
  tutorialRepository: mocks,
}));

const wrap = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TutorialGuide />
    </QueryClientProvider>
  );
};

/** 평소(시작 안내가 아닐 때)에는 한 줄 알약으로 접혀 있다. 단계 목록은 '모두 보기'를 눌러야 열린다. */
const openGuide = async () => {
  await userEvent.click(
    await screen.findByRole('button', { name: '모두 보기' })
  );
};

describe('T-TUT 튜토리얼 안내층(시안 _tut.js, FDD NB-17)', () => {
  beforeEach(() => {
    nav.path = '/dashboard/student';
    nav.push.mockReset();
    Object.values(mocks).forEach((fn) => fn.mockReset());
    mocks.complete.mockResolvedValue(false);
    mocks.skip.mockResolvedValue(undefined);
    mocks.quit.mockResolvedValue(undefined);
    mocks.pause.mockResolvedValue(undefined);
    mocks.resume.mockResolvedValue(undefined);
    mocks.wrongAnswers.mockResolvedValue({ totalCount: 0, items: [] });
  });

  it('T-TUT-1 마친 단계 다음이 지금 단계다(1·2 마침 → 3단계), 다 마치면 없다', () => {
    expect(currentTutorialStep([])?.step).toBe(1);
    expect(
      currentTutorialStep([
        { step: 1, state: 'DONE', exp: 10 },
        { step: 2, state: 'SKIPPED', exp: 0 },
      ])?.step
    ).toBe(3);
    expect(
      currentTutorialStep(
        TUTORIAL_STEPS.map((def) => ({ step: def.step, state: 'DONE', exp: 0 }))
      )
    ).toBeNull();
    expect(TUTORIAL_STEPS.reduce((sum, def) => sum + def.exp, 0)).toBe(60);
  });

  it('T-TUT-2a 서버가 마칠 수 있다고(ready) 알릴 때만 완료 요청을 보낸다 — 아니면 422 를 만들지 않는다', async () => {
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: [],
      totalExp: 0,
      ready: [],
    });
    wrap();
    await screen.findByTestId('tutorial-guide');
    await waitFor(() => expect(mocks.get).toHaveBeenCalled());
    expect(mocks.complete).not.toHaveBeenCalled();
  });

  it('T-TUT-2 열린 튜토리얼은 지금 단계를 보여 주고, 서버가 마칠 수 있다고 하면 마침을 보낸다', async () => {
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: [],
      totalExp: 0,
      ready: [1],
    });
    wrap();
    const guide = await screen.findByTestId('tutorial-guide');
    expect(guide).toHaveAttribute('data-step', '1');
    // 처음 시작 안내만 펼쳐 열린다(시안 start).
    expect(guide).toHaveAttribute('data-fresh', 'true');
    expect(guide).toHaveTextContent('첫 개념노트 쓰기');
    await waitFor(() => expect(mocks.complete).toHaveBeenCalledWith(1));
  });

  it('T-TUT-2b 1024 미만의 접힌 알약은 겹침 순서를 올리지 않는다(스크롤해도 머리 줄의 알림·프로필을 덮지 않는다)', async () => {
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: [{ step: 1, state: 'DONE', exp: 10 }],
      totalExp: 10,
    });
    wrap();
    const guide = await screen.findByTestId('tutorial-guide');
    expect(guide).toHaveAttribute('data-folded', 'true');
    expect(guide.className).toContain('max-shell:static');
    // 세로 flex 의 자식은 static 이어도 z-index 가 먹어, 따라오는 머리 줄(chrome) 위에 그려진다.
    expect(guide.className).toContain('max-shell:z-auto');
  });

  it('T-TUT-3 서버가 1단계를 마쳤다고 하면 곧바로 2단계로 넘어간다(시안 결함 15: 저장 뒤 이어짐)', async () => {
    mocks.get
      .mockResolvedValueOnce({
        status: 'OPEN',
        steps: [],
        totalExp: 0,
        ready: [1],
      })
      .mockResolvedValue({
        status: 'OPEN',
        steps: [{ step: 1, state: 'DONE', exp: 10 }],
        totalExp: 10,
      });
    mocks.complete.mockResolvedValue(true);
    wrap();
    await waitFor(() =>
      expect(screen.getByTestId('tutorial-guide')).toHaveAttribute(
        'data-step',
        '2'
      )
    );
  });

  it('T-TUT-4 읽기 단계의 "확인했어요" 는 마침을 보내고, "다음에 계속하기" 는 끝내지 않고 접어 둔다(pause)', async () => {
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: [{ step: 1, state: 'DONE', exp: 10 }],
      totalExp: 10,
    });
    wrap();
    await openGuide();
    await userEvent.click(
      await screen.findByRole('button', { name: '확인했어요' })
    );
    expect(mocks.complete).toHaveBeenCalledWith(2);
    await userEvent.click(
      screen.getByRole('button', { name: '다음에 계속하기' })
    );
    expect(mocks.pause).toHaveBeenCalled();
    expect(mocks.quit).not.toHaveBeenCalled();
  });

  it('T-TUT-4b 6단계 "다음" 은 마침을 저장한 뒤 내 성과(/learning)로 간다(시안 _tut.js T6 nx=perf, UF-2 n19)', async () => {
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: [1, 2, 3, 4, 5].map((step) => ({ step, state: 'DONE', exp: 5 })),
      totalExp: 25,
    });
    mocks.complete.mockResolvedValue(true);
    wrap();
    await openGuide();
    await userEvent.click(await screen.findByTestId('tutorial-read-next'));
    expect(mocks.complete).toHaveBeenCalledWith(6);
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/learning'));
  });

  it('T-TUT-4c 6단계 마침 저장이 실패하면 이동하지 않는다', async () => {
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: [1, 2, 3, 4, 5].map((step) => ({ step, state: 'DONE', exp: 5 })),
      totalExp: 25,
    });
    mocks.complete.mockResolvedValue(false);
    wrap();
    await openGuide();
    await userEvent.click(await screen.findByRole('button', { name: '다음' }));
    await waitFor(() => expect(mocks.complete).toHaveBeenCalledWith(6));
    expect(nav.push).not.toHaveBeenCalled();
    expect(await screen.findByTestId('tutorial-read-failed')).toHaveTextContent(
      '저장하지 못했어요'
    );
  });

  it('T-TUT-5 그만뒀거나 끝난 튜토리얼은 아무것도 그리지 않는다', async () => {
    mocks.get.mockResolvedValue({ status: 'QUIT', steps: [], totalExp: 0 });
    wrap();
    await waitFor(() => expect(mocks.get).toHaveBeenCalled());
    expect(screen.queryByTestId('tutorial-guide')).toBeNull();
  });

  it('T-TUT-6 처음 열면 일곱 단계가 한 서랍에 나열되고 "나중에 / 1단계 시작" 이 있다(시안 start)', async () => {
    mocks.get.mockResolvedValue({ status: 'OPEN', steps: [], totalExp: 0 });
    wrap();
    const guide = await screen.findByTestId('tutorial-guide');
    expect(guide).toHaveAttribute('data-fresh', 'true');
    expect(guide.querySelectorAll('li')).toHaveLength(7);
    expect(screen.getByText('나중에')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '1단계 시작' })).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes'
    );
  });

  it('T-TUT-6b 편집 화면(노트 쓰기)에서는 서랍이 머리 한 줄로 접혀 시작하고 머리줄 칩은 없다(시안 _tut.js 서랍 하나)', async () => {
    nav.path = '/dashboard/student/unit-notes/17/write';
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: [{ step: 1, kind: 'NOTE', status: 'DONE' }],
      totalExp: 10,
    });
    wrap();
    const guide = await screen.findByTestId('tutorial-guide');
    expect(guide).toHaveAttribute('data-folded', 'true');
    expect(screen.queryByTestId('tutorial-chip')).toBeNull();
  });

  it('T-TUT-7 4단계 "풀이 고치러 가기"는 있는 풀이노트 상세로 가고, 풀이가 없으면 건너뛰기 안내가 뜬다 (B-1)', async () => {
    const done = [1, 2, 3].map((step) => ({ step, state: 'DONE', exp: 5 }));
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: done,
      totalExp: 20,
      fixTarget: 42,
    });
    const { unmount } = wrap();
    await openGuide();
    expect(
      await screen.findByRole('link', { name: '풀이 고치러 가기' })
    ).toHaveAttribute('href', '/dashboard/student/solution-notes/42');
    unmount();

    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: done,
      totalExp: 20,
      fixTarget: null,
    });
    wrap();
    await openGuide();
    expect(
      await screen.findByText(/고칠 풀이가 아직 없어요/)
    ).toBeInTheDocument();
    expect(screen.getByText('건너뛰기')).toBeInTheDocument();
  });

  it('T-TUT-8 진행 중에는 한 줄 알약으로 접혀 있어 화면 내용을 가리지 않고, 모두 보기를 눌러야 단계 목록이 열린다(회장 12-19)', async () => {
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: [{ step: 1, state: 'DONE', exp: 10 }],
      totalExp: 10,
    });
    wrap();
    const guide = await screen.findByTestId('tutorial-guide');
    expect(guide).toHaveAttribute('data-folded', 'true');
    expect(guide.querySelectorAll('li')).toHaveLength(0);
    await openGuide();
    expect(guide).toHaveAttribute('data-folded', 'false');
    expect(guide.querySelectorAll('li')).toHaveLength(7);
  });
});

/** jsdom 은 크기가 0 이라 누를 곳 요소를 만들어 크기를 준다. */
const target = (attr: string, value: string) => {
  const element = document.createElement('button');
  element.setAttribute(attr, value);
  element.getBoundingClientRect = () =>
    ({ left: 40, top: 60, width: 120, height: 80 }) as DOMRect;
  document.body.appendChild(element);
  return element;
};
const stepsDone = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    step: i + 1,
    state: 'DONE',
    exp: 5,
  }));

describe('T-TUT 누를 곳 표시와 6단계 날짜(3.1.10 결함 A199·A221·A225)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    nav.path = '/dashboard/student/review';
    Object.values(mocks).forEach((fn) => fn.mockReset());
    mocks.complete.mockResolvedValue(true);
    mocks.wrongAnswers.mockResolvedValue({ totalCount: 0, items: [] });
    document.body.innerHTML = '';
  });

  it('T-TUT-MARK-1 2단계는 N회독 첫 칸에 표시가 뜨고, 그 칸을 누르면 2단계를 마친다', async () => {
    const first = target('data-testid', 'review-quest-item');
    const second = target('data-testid', 'review-quest-item');
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: stepsDone(1),
      totalExp: 10,
    });
    wrap();
    const mark = await screen.findByTestId('tutorial-mark');
    expect(mark.style.left).toBe('40px');
    expect(mark.style.width).toBe('120px');
    // 안내 카드가 숨는 사진 편집 중에는 표시도 숨는다.
    expect(mark).toHaveClass('[body[data-note-photo-editing]_&]:invisible');
    await userEvent.click(second);
    expect(mocks.complete).not.toHaveBeenCalled();
    await userEvent.click(first);
    expect(mocks.complete).toHaveBeenCalledWith(2);
  });

  it('T-TUT-MARK-2 누를 곳이 없는 화면과 시작 안내에는 표시가 없다', async () => {
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: stepsDone(1),
      totalExp: 10,
    });
    const { unmount } = wrap();
    await screen.findByTestId('tutorial-guide');
    expect(screen.queryByTestId('tutorial-mark')).toBeNull();
    unmount();

    nav.path = '/dashboard/student';
    target('aria-label', '개념노트 쓰기');
    mocks.get.mockResolvedValue({ status: 'OPEN', steps: [], totalExp: 0 });
    wrap();
    await screen.findByTestId('tutorial-guide');
    expect(screen.queryByTestId('tutorial-mark')).toBeNull();
  });

  it('T-TUT-MARK-3 3단계는 차례를 넘기면 표시가 다음 곳으로 옮겨간다', async () => {
    target('aria-label', '보기 전환');
    const bar = target('data-testid', 'edit-bottom-bar');
    bar.getBoundingClientRect = () =>
      ({ left: 8, top: 500, width: 300, height: 56 }) as DOMRect;
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: stepsDone(2),
      totalExp: 15,
    });
    wrap();
    expect((await screen.findByTestId('tutorial-mark')).style.left).toBe(
      '40px'
    );
    await openGuide();
    await userEvent.click(screen.getByTestId('tutorial-tip-next'));
    await waitFor(() =>
      expect(screen.getByTestId('tutorial-mark').style.left).toBe('8px')
    );
  });

  it('T-TUT-DATE 6단계는 방금 푼 문제의 다음 회독 날짜를 보여 준다', async () => {
    const at = (days: number) =>
      new Date(Date.now() + days * 86_400_000).toISOString();
    const date = new Date(at(3));
    mocks.wrongAnswers.mockResolvedValue({
      totalCount: 3,
      items: [
        { id: 5, status: 'ACTIVE', nextReviewAt: at(9) },
        { id: 8, status: 'ACTIVE', nextReviewAt: at(3) },
        { id: 9, status: 'GRADUATED', nextReviewAt: at(1) },
      ],
    });
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: stepsDone(5),
      totalExp: 55,
    });
    wrap();
    await openGuide();
    expect(
      await screen.findByText(
        new RegExp(`다음 회독은 ${date.getMonth() + 1}/${date.getDate()}이에요`)
      )
    ).toBeInTheDocument();
  });

  it('T-TUT-DATE-EMPTY 잡힌 날짜가 없으면 원래 안내 글을 둔다', async () => {
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: stepsDone(5),
      totalExp: 55,
    });
    wrap();
    await openGuide();
    await waitFor(() => expect(mocks.wrongAnswers).toHaveBeenCalled());
    expect(screen.getByText(/다음 회독 날짜를 확인해요/)).toBeInTheDocument();
  });
});
