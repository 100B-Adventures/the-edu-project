import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TutorialRestartRow } from './student-my-page';

const mocks = vi.hoisted(() => ({ restart: vi.fn(), push: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/features/tutorial/api/tutorial.repository', () => ({
  tutorialRepository: { restart: mocks.restart },
}));

const renderRow = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TutorialRestartRow />
    </QueryClientProvider>
  );

describe('A181 마이페이지 튜토리얼 다시 하기', () => {
  beforeEach(() => {
    mocks.restart.mockReset();
    mocks.push.mockReset();
  });

  it('누르면 서버에 다시 시작을 보내고 내 학습으로 간다', async () => {
    mocks.restart.mockResolvedValue(undefined);
    renderRow();
    fireEvent.click(screen.getByTestId('tutorial-restart'));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith('/dashboard/student')
    );
    expect(mocks.restart).toHaveBeenCalledTimes(1);
  });

  it('서버가 실패하면 이유를 보이고 이동하지 않는다', async () => {
    mocks.restart.mockRejectedValue(new Error('x'));
    renderRow();
    fireEvent.click(screen.getByTestId('tutorial-restart'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '다시 시작하지 못했어요'
    );
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
