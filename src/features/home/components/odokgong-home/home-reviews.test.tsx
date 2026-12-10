import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { HomeReviews } from './odokgong-home';

const mocks = vi.hoisted(() => ({ reviews: vi.fn() }));

vi.mock('@/features/mvp-h-slice3/api/backend-extras', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  backendExtras: { homeReviews: mocks.reviews },
}));

const review = (id: number) => ({
  id,
  body: `후기 ${id}`,
  authorLabel: '학생',
  gradeLabel: '고2',
  example: false,
});

describe('홈 후기 띠 (PRD AC-82c)', () => {
  test('T-HM-RVW-2 후기가 둘 이상이면 옆으로 흐르는 띠로 그리고 이어 붙인 둘째 줄은 보조기기에서 숨긴다', async () => {
    mocks.reviews.mockResolvedValue([review(1), review(2)]);
    render(<HomeReviews />);
    expect(await screen.findByTestId('home-review-track')).toHaveClass(
      'home-review-track'
    );
    const items = screen.getAllByTestId('home-review-item');
    expect(items).toHaveLength(4);
    expect(items[2]).toHaveAttribute('aria-hidden', 'true');
    expect(items[0]).not.toHaveAttribute('aria-hidden');
  });
});
