import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { EbookPurchaseBox } from './ebook-purchase-box';

const state = vi.hoisted(() => ({
  ebook: null as null | { courseId: number; productId: number; price: number },
}));

vi.mock('../hooks/use-sales-offers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/use-sales-offers')>()),
  useSalesOffers: () => ({
    data: { program: null, ebook: state.ebook },
    loading: false,
    error: false,
    reload: vi.fn(),
  }),
}));

describe('전자책 자물쇠 칸 (시안 library.html:91, 대조표 #8)', () => {
  beforeEach(() => {
    state.ebook = null;
  });

  test('T-EBK-1 전자책 상품이 있으면 바로 사기가 그 상품 결제로 간다', () => {
    state.ebook = { courseId: 4, productId: 21, price: 99000 };
    render(<EbookPurchaseBox />);
    expect(screen.getByText(/99,000원/)).toBeVisible();
    expect(screen.getByRole('link', { name: '바로 사기' })).toHaveAttribute(
      'href',
      '/checkout?courseId=4&productId=21'
    );
    expect(
      screen.getByRole('link', { name: '레벨 테스트 받기' })
    ).toHaveAttribute('href', '/level');
  });

  test('T-EBK-2 전자책 상품을 못 찾으면 바로 사기는 전자책 안내로 가고 죽지 않는다', () => {
    render(<EbookPurchaseBox />);
    expect(screen.getByRole('link', { name: '바로 사기' })).toHaveAttribute(
      'href',
      '/ebook'
    );
  });
});
