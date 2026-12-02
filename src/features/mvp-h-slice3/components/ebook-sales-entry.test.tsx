import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { EbookSalesEntry } from './ebook-sales-entry';

const state = vi.hoisted(() => ({
  ebook: null as null | { courseId: number; productId: number; price: number },
  loading: false,
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: state.replace }),
}));
vi.mock('../hooks/use-sales-offers', () => ({
  useSalesOffers: () => ({
    data: { program: null, ebook: state.ebook },
    loading: state.loading,
    error: false,
    reload: vi.fn(),
  }),
}));

describe('공개 전자책 진입 (시안 home.html:221·247·284, 대조표 #9)', () => {
  beforeEach(() => {
    state.ebook = null;
    state.loading = false;
    state.replace.mockClear();
  });

  test('T-EBK-3 전자책 상품이 있는 강의의 판매 상세로 바로 보낸다', async () => {
    state.ebook = { courseId: 4, productId: 21, price: 99000 };
    render(<EbookSalesEntry />);
    await waitFor(() =>
      expect(state.replace).toHaveBeenCalledWith('/courses/4')
    );
  });

  test('T-EBK-4 상품이 없으면 이유와 서재 미리보기 길을 보여 준다', () => {
    render(<EbookSalesEntry />);
    expect(state.replace).not.toHaveBeenCalled();
    expect(screen.getByText('전자책 판매를 준비하고 있어요')).toBeVisible();
    expect(screen.getByRole('link', { name: '서재 미리보기' })).toHaveAttribute(
      'href',
      '/library'
    );
  });
});
