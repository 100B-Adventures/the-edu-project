import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { EbookCourseDetail } from './ebook-course-detail';

const mocks = vi.hoisted(() => ({
  products: { data: undefined as unknown, isPending: true },
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../hooks', () => ({
  useCourseDetailQuery: () => ({}),
  useCourseProductsQuery: () => mocks.products,
}));

describe('전자책 상세 구매 단추(상품 조회 중·후)', () => {
  beforeEach(() => {
    mocks.products = { data: undefined, isPending: true };
  });

  test('T-EBK-LOAD 상품을 읽는 동안에는 단추가 꺼져 있고 왜 비었는지 "가격을 불러오는 중이에요"로 말한다', () => {
    render(<EbookCourseDetail courseId={1003} />);
    const button = screen.getAllByTestId('ebook-buy-button')[0];
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent('가격을 불러오는 중이에요');
  });

  test('T-EBK-PRICE 상품이 오면 가격이 붙은 단추가 열린다', () => {
    mocks.products = {
      isPending: false,
      data: [{ productId: 8, planType: 'SELF_PACED', price: 99000 }],
    };
    render(<EbookCourseDetail courseId={1003} />);
    const button = screen.getAllByTestId('ebook-buy-button')[0];
    expect(button).toBeEnabled();
    expect(button).toHaveTextContent('99,000원에 책 받기');
  });

  test('거절: 상품 조회가 끝났는데 전자책 상품이 없으면 불러오는 중이라고 하지 않고 꺼진 "책 받기"로 둔다', () => {
    mocks.products = { isPending: false, data: [] };
    render(<EbookCourseDetail courseId={1003} />);
    const button = screen.getAllByTestId('ebook-buy-button')[0];
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent(/^책 받기$/);
  });

  test('T-DQA26-BAR 아래 고정 줄에도 가격과 "99,000원에 책 받기"가 뜬다(시안 v3.1.13 pub.ebook 390)', () => {
    mocks.products = {
      isPending: false,
      data: [{ productId: 8, planType: 'SELF_PACED', price: 99000 }],
    };
    render(<EbookCourseDetail courseId={1003} />);
    const bar = screen.getByTestId('ebook-mobile-bar');
    expect(bar).toHaveTextContent('99,000원에 책 받기');
    expect(bar).toHaveTextContent('내려받기 전이면 전액 환불');
  });
});
