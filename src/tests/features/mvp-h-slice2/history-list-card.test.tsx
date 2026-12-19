import {
  HistoryListPanel,
  historySubline,
} from '@/features/open-challenge/components/solve/history-list-panel';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

const getHistory = vi.hoisted(() => vi.fn());
vi.mock('@/entities/solution-note', async (orig) => ({
  ...(await orig<object>()),
  solutionNoteRepository: { getHistory },
}));

const base = {
  submittedAt: '2026-11-13T20:00:00',
  labels: ['SUBMITTED_BEFORE_EXPLANATION'],
  thumbUrl: null,
  versionCount: 1,
};

describe('T-HIST-F 예전 풀이 카드(시안 v3.1.11)', () => {
  beforeEach(() => getHistory.mockReset());

  it('T-HIST-F1 막힌 이유와 선생님 핀 수가 둘째 줄에, 해설 보고 낸 풀이는 라벨로 나온다', () => {
    expect(
      historySubline({
        ...base,
        solutionNoteId: 1,
        isCorrect: false,
        elapsedSeconds: 840,
        stuckReasons: ['NOT_FINISHED'],
        teacherPinCount: 1,
      })
    ).toBe('마무리 못 함 · 선생님 핀 1');
    expect(
      historySubline({
        ...base,
        solutionNoteId: 2,
        isCorrect: true,
        labels: ['SUBMITTED_AFTER_EXPLANATION'],
        elapsedSeconds: 1260,
        stuckReasons: [],
        teacherPinCount: 0,
      })
    ).toBe('해설 보고 낸 풀이');
  });

  it('T-HIST-F2 거절: 막힌 이유도 핀도 해설 열람도 없으면 둘째 줄이 비고, 오른쪽 배지는 틀림·맞음만 쓴다', async () => {
    getHistory.mockResolvedValue({
      totalCount: 2,
      items: [
        {
          ...base,
          solutionNoteId: 1,
          isCorrect: false,
          elapsedSeconds: 840,
          stuckReasons: ['NOT_FINISHED'],
          teacherPinCount: 1,
        },
        {
          ...base,
          solutionNoteId: 2,
          isCorrect: true,
          elapsedSeconds: 0,
          stuckReasons: [],
          teacherPinCount: 0,
        },
      ],
    });
    renderWithQuery(<HistoryListPanel challengeId={4006} />);
    const cards = await screen.findAllByTestId('history-item');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('11/13 · 14분');
    expect(cards[0]).toHaveTextContent('마무리 못 함 · 선생님 핀 1');
    expect(cards[0]).toHaveTextContent('틀림');
    expect(cards[1]).toHaveTextContent('맞음');
    expect(cards[1]).not.toHaveTextContent('분');
    const first = cards[0];
    expect(first).toBeDefined();
    await userEvent.click(first!);
    expect(screen.getByTestId('history-detail')).toBeVisible();
  });
});
