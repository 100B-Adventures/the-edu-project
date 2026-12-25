import { QuestSection } from '@/features/review/components/review-panels';
import { ReviewPreviewDialog } from '@/features/review/components/review-preview-dialog';
import { questItemToCard } from '@/features/review/quest-preview';
import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

const item = (position: number, wrongAnswerId: number | null) =>
  ({
    position,
    wrongAnswerId,
    challengeId: 100 + position,
    title: `문제 ${position}`,
    solvedStatus: 'PENDING',
    reason: '추천',
    thumbUrl: null,
    expReward: 10,
  }) as never;

const quest = (items: never[]) => ({ items, expReward: 30 }) as never;

describe('mvph 디자인 QA F9: 오늘 퀘스트 새 문제 표식', () => {
  afterEach(cleanup);

  it('새 문제와 다시 풀 문제를 센 머리말과 칸마다의 표를 보인다', () => {
    renderWithProviders(
      <QuestSection
        quest={quest([item(1, null), item(2, 7), item(3, 8)])}
        onOpen={vi.fn()}
      />
    );
    expect(
      screen.getByText('새 문제 1 · 다시 풀 문제 2 · 누르면 문제부터 봐요')
    ).toBeInTheDocument();
    expect(
      screen.getAllByTestId('quest-kind').map((tag) => tag.textContent)
    ).toEqual(['처음 풀기', '다시 풀기', '다시 풀기']);
  });

  it('거절: 새 문제가 0 이면 그 수를 적지 않는다', () => {
    renderWithProviders(
      <QuestSection
        quest={quest([item(1, 6), item(2, 7)])}
        onOpen={vi.fn()}
      />
    );
    expect(
      screen.getByText('다시 풀 문제 2 · 누르면 문제부터 봐요')
    ).toBeInTheDocument();
    expect(screen.queryByText(/새 문제/)).toBeNull();
  });

  it('새 문제 미리보기는 처음 푸는 문제 안내만 있고 다음 회독·예전 풀이가 없다', () => {
    renderWithProviders(
      <ReviewPreviewDialog
        card={questItemToCard(item(1, null))}
        onClose={() => {}}
      />
    );
    expect(screen.getByTestId('review-preview-new')).toHaveTextContent(
      '처음 푸는 문제예요'
    );
    expect(screen.getByTestId('review-preview-blank')).toHaveTextContent(
      '풀기 시작'
    );
    expect(screen.queryByTestId('review-preview-next')).toBeNull();
    expect(screen.queryByTestId('review-preview-history')).toBeNull();
  });

  it('풀다 만 새 문제(줄은 있고 0회독)는 퀘스트 시트에서도 새 문제다', () => {
    renderWithProviders(
      <ReviewPreviewDialog
        card={questItemToCard({
          ...(item(3, 7) as object),
          fresh: true,
        } as never)}
        onClose={() => {}}
      />
    );
    expect(screen.getByTestId('review-preview-new')).toHaveTextContent(
      '처음 푸는 문제예요'
    );
    expect(screen.getByTestId('review-preview-blank')).toHaveTextContent(
      '풀기 시작'
    );
    expect(screen.queryByTestId('review-preview-history')).toBeNull();
  });

  it('기한 글자가 없는 다시 풀 문제에 "다음 회독은 예요" 를 붙이지 않는다', () => {
    renderWithProviders(
      <ReviewPreviewDialog
        card={questItemToCard(item(2, 7))}
        onClose={() => {}}
      />
    );
    expect(screen.queryByTestId('review-preview-next')).toBeNull();
    expect(screen.getByTestId('review-preview-history')).toBeInTheDocument();
  });
});
