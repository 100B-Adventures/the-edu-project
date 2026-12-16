import type { ReviewOverview } from '@/entities/wrong-answer';
import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LevelBar, QuestSection } from './review-panels';

const mocks = vi.hoisted(() => ({
  tutorial: vi.fn(),
  track: vi.fn(),
}));

vi.mock('@/features/tutorial/hooks/use-tutorial', () => ({
  useTutorialView: () => ({ data: mocks.tutorial() }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: { track: mocks.track() } }),
}));
vi.mock('@/features/point/hooks/use-point', () => ({
  useMyPointWalletQuery: () => ({ data: { balance: 1240 } }),
}));

const quest = {
  expReward: 70,
  items: [
    {
      position: 1,
      wrongAnswerId: 1,
      challengeId: 1,
      title: '외분점 좌표',
      unitTitle: '내분점과 외분점',
      expReward: 30,
    },
    {
      position: 2,
      wrongAnswerId: 2,
      challengeId: 2,
      title: '수열 점화식',
      expReward: 20,
    },
    {
      position: 3,
      wrongAnswerId: 3,
      challengeId: 3,
      title: '삼각형 넓이 비',
      expReward: 20,
    },
  ],
} as NonNullable<ReviewOverview['quest']>;

const overview = {
  today: '2026-12-17',
  reviewDay: 6,
  me: { level: 4, exp: 320, expToNext: 180 },
} as ReviewOverview;

describe('시험 항목 AC-62c 튜토리얼 퀘스트 첫 칸 · 트랙별 부제 (시안 review.html drawQ·:299)', () => {
  beforeEach(() => {
    mocks.tutorial.mockReturnValue(undefined);
    mocks.track.mockReturnValue('PAID');
  });
  afterEach(cleanup);

  it('AC-62c-1 튜토리얼 2단계면 첫 칸이 "처음 풀어 볼 문제 +5 EXP" 이고 부제가 바뀐다', () => {
    mocks.tutorial.mockReturnValue({
      status: 'OPEN',
      steps: [{ step: 1, state: 'DONE', exp: 10 }],
    });
    renderWithProviders(
      <QuestSection
        quest={quest}
        onOpen={() => {}}
      />
    );
    expect(
      screen.getByText('튜토리얼 문제 하나 + 추천 2문제')
    ).toBeInTheDocument();
    const [first, second] = screen.getAllByTestId('review-quest-item');
    expect(first).toHaveAttribute('data-tutorial', 'true');
    expect(first).toHaveTextContent('처음 풀어 볼 문제');
    expect(first).toHaveTextContent(
      '튜토리얼 · 내분점과 외분점 · 원문 해설 있음'
    );
    expect(first).toHaveTextContent('+5 EXP');
    expect(second).not.toHaveAttribute('data-tutorial');
    expect(second).toHaveTextContent('수열 점화식');
  });

  it('AC-62c-2 거절: 튜토리얼 중이 아니면(없음·다른 단계) 보통 퀘스트 그대로다', () => {
    mocks.tutorial.mockReturnValue({
      status: 'OPEN',
      steps: [
        { step: 1, state: 'DONE', exp: 10 },
        { step: 2, state: 'DONE', exp: 5 },
      ],
    });
    renderWithProviders(
      <QuestSection
        quest={quest}
        onOpen={() => {}}
      />
    );
    expect(
      screen.getByText('추천 3문제 · 누르면 문제부터 봐요')
    ).toBeInTheDocument();
    expect(screen.queryByText('처음 풀어 볼 문제')).toBeNull();
  });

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
