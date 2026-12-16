import type { ReviewCard } from '@/entities/wrong-answer';
import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ReviewPreviewDialog } from './review-preview-dialog';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

const card = (dueBadge: ReviewCard['dueBadge']): ReviewCard => ({
  wrongAnswerId: 1,
  challengeId: 10,
  title: '외분점 좌표',
  unitName: '수학',
  thumbUrl: null,
  reasons: [],
  reasonText: null,
  dueBadge,
  reviewCount: 2,
  maxReviews: 5,
});

describe('시험 항목 A112 미리보기 창 다음 회독 안내 (시안 review.html:300 #pvW)', () => {
  afterEach(cleanup);

  it('A112-1 아직 풀 때가 아닌 문제는 다음 회독 날짜와 "미리 풀어도 돼요"를 보여 준다', () => {
    renderWithProviders(
      <ReviewPreviewDialog
        card={card({ kind: 'TOMORROW', label: '내일 풀 때' })}
        onClose={() => {}}
      />
    );
    expect(screen.getByTestId('review-preview-next')).toHaveTextContent(
      '다음 회독은 내일이에요. 미리 풀어도 돼요.'
    );
  });

  it('A112-2 거절: 지금 풀 때인 문제에는 다음 회독 안내를 붙이지 않는다', () => {
    renderWithProviders(
      <ReviewPreviewDialog
        card={card({ kind: 'DUE_NOW', label: '이제 풀 때' })}
        onClose={() => {}}
      />
    );
    expect(screen.queryByTestId('review-preview-next')).toBeNull();
  });
});
