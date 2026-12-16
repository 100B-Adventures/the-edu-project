import type { ReviewOverview } from '@/entities/wrong-answer';
import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LevelBar } from './review-panels';

const mocks = vi.hoisted(() => ({
  track: vi.fn(),
}));

vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: { track: mocks.track() } }),
}));
vi.mock('@/features/point/hooks/use-point', () => ({
  useMyPointWalletQuery: () => ({ data: { balance: 1240 } }),
}));

const overview = {
  today: '2026-12-17',
  reviewDay: 6,
  me: { level: 4, exp: 320, expToNext: 180 },
} as ReviewOverview;

describe('시험 항목 트랙별 부제 (시안 review.html drawQ·:299)', () => {
  beforeEach(() => {
    mocks.track.mockReturnValue('PAID');
  });
  afterEach(cleanup);

  it('A111-1 부제: 무료는 "내가 푼 문제만", 1:1 은 "김쌤 숙제 포함", 58일은 회독 일수', () => {
    mocks.track.mockReturnValue('FREE');
    const { rerender } = renderWithProviders(<LevelBar overview={overview} />);
    expect(
      screen.getByText('잊을 때쯤 다시 · 내가 푼 문제만')
    ).toBeInTheDocument();
    mocks.track.mockReturnValue('ONE');
    rerender(<LevelBar overview={overview} />);
    expect(
      screen.getByText('잊을 때쯤 다시 · 김쌤 숙제 포함')
    ).toBeInTheDocument();
    mocks.track.mockReturnValue('PAID');
    rerender(<LevelBar overview={overview} />);
    expect(screen.getByText('잊을 때쯤 다시 · 회독 6일째')).toBeInTheDocument();
  });
});
