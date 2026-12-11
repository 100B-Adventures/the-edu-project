import { TutorialResumeCard } from '@/features/tutorial/components/tutorial-resume-card';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  resume: vi.fn(),
  quit: vi.fn(),
  push: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/student',
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/features/tutorial/api/tutorial.repository', () => ({
  tutorialRepository: mocks,
}));

const wrap = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <TutorialResumeCard />
    </QueryClientProvider>
  );

describe('T-TUT-C 내 학습 튜토리얼 진행 카드(시안 _tut.js card, "나중에" 뒤 다시 들어오는 길)', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((fn) => fn.mockReset());
    mocks.resume.mockResolvedValue(undefined);
    mocks.quit.mockResolvedValue(undefined);
  });

  it('T-TUT-C1 접어 둔(PAUSED) 튜토리얼만 카드가 뜨고 열림·끝남·그만둠은 안 뜬다', async () => {
    mocks.get.mockResolvedValue({
      status: 'OPEN',
      steps: [],
      totalExp: 0,
    });
    wrap();
    await waitFor(() => expect(mocks.get).toHaveBeenCalled());
    expect(screen.queryByTestId('tutorial-resume-card')).toBeNull();
  });

  it('T-TUT-C2 이어서 하기는 접힘을 풀고 멈춘 단계(4단계는 풀이노트 상세)로 간다', async () => {
    mocks.get.mockResolvedValue({
      status: 'PAUSED',
      steps: [1, 2, 3].map((step) => ({ step, state: 'DONE', exp: 5 })),
      totalExp: 15,
      fixTarget: 42,
    });
    wrap();
    const card = await screen.findByTestId('tutorial-resume-card');
    expect(card).toHaveTextContent('튜토리얼 4/7 · 해설 보며 고치기');
    expect(card.querySelectorAll('li')).toHaveLength(7);
    await userEvent.click(screen.getByRole('button', { name: '이어서 하기' }));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(
        '/dashboard/student/solution-notes/42'
      )
    );
    expect(mocks.resume).toHaveBeenCalled();
  });

  it('T-TUT-C3 그만하기는 확인을 거쳐 끝내고, 취소하면 아무것도 보내지 않는다', async () => {
    mocks.get.mockResolvedValue({ status: 'PAUSED', steps: [], totalExp: 0 });
    wrap();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await userEvent.click(
      await screen.findByRole('button', { name: '그만하기' })
    );
    expect(mocks.quit).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    await userEvent.click(screen.getByRole('button', { name: '그만하기' }));
    await waitFor(() => expect(mocks.quit).toHaveBeenCalled());
  });
});
