import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SolutionPanel } from './solution-panel';

const viewCost = vi.hoisted(() => vi.fn());

vi.mock('@/features/point/hooks/use-point', () => ({
  useSolutionViewCostQuery: viewCost,
}));
vi.mock('../../hooks/use-open-challenge', () => ({
  useChallengeSolutionMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));

const open = () => {
  render(
    <SolutionPanel
      attemptId="7"
      challengeId={3}
      isLoggedIn
    />
  );
  fireEvent.click(screen.getByRole('button', { name: '정답 해설' }));
};

describe('해설 확인 창의 값은 서버 비용 조회를 따른다', () => {
  it('제출 뒤처럼 서버가 무료라고 하면 무료로 안내한다', () => {
    viewCost.mockReturnValue({ data: { free: true, cost: 0 } });
    open();
    expect(screen.getByRole('button', { name: '무료로 보기' })).toBeVisible();
    expect(screen.queryByText(/30 포인트/)).toBeNull();
    expect(viewCost).toHaveBeenCalledWith(
      expect.objectContaining({ attemptId: '7', challengeId: 3 })
    );
  });

  it('값을 받기 전에는 30 포인트로 안내한다', () => {
    viewCost.mockReturnValue({ data: undefined });
    open();
    expect(
      screen.getByRole('button', { name: '30 포인트 쓰고 보기' })
    ).toBeVisible();
  });
});
