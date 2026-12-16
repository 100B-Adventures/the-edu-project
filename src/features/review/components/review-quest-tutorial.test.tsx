import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { QuestSection } from './review-panels';

vi.mock('next/image', () => ({ default: () => null }));

const quest = (provider: string) => ({
  expReward: 5,
  items: [
    {
      position: 1,
      provider,
      wrongAnswerId: 9,
      title: '일반 제목',
      solvedStatus: 'UNSOLVED',
      reason: '',
      expReward: 5,
    },
  ],
});

describe('T-G5-TUTP-FE 튜토리얼 퀘스트 첫 칸(PRD AC-62c)', () => {
  it('T-G5-TUTP-FE-1 TUTORIAL 칸은 운영 지정 문제 제목과 "원문 해설 있음" 을 보여 준다', () => {
    render(
      <QuestSection
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        quest={quest('TUTORIAL') as any}
        onOpen={() => {}}
        tutorialProblem={{ title: '지정 문제', hasOriginalExplanation: true }}
      />
    );
    expect(screen.getByText('지정 문제')).toBeInTheDocument();
    expect(screen.getByTestId('quest-tutorial-explain')).toBeInTheDocument();
  });

  it('T-G5-TUTP-FE-2 거절: TUTORIAL 이 아닌 칸은 지정 문제로 바꾸지 않고 해설 표시도 없다', () => {
    render(
      <QuestSection
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        quest={quest('RECOMMENDED') as any}
        onOpen={() => {}}
        tutorialProblem={{ title: '지정 문제', hasOriginalExplanation: true }}
      />
    );
    expect(screen.getByText('일반 제목')).toBeInTheDocument();
    expect(screen.queryByTestId('quest-tutorial-explain')).toBeNull();
  });
});
