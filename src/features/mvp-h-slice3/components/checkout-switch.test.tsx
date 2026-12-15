import { renderWithProviders } from '@/tests/utils';
import { configure, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { CheckoutPage } from './checkout-pages';

configure({ asyncUtilTimeout: 5000 });

const mocks = vi.hoisted(() => ({
  getCourseProducts: vi.fn(),
  search: new URLSearchParams(''),
  loadOffers: vi.fn(),
}));

vi.mock('@/providers/session/session-context', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/providers/session/session-context')
  >()),
  useSession: () => ({ status: 'unauthenticated' }),
}));
vi.mock('../hooks/use-sales-offers', () => ({
  loadSalesOffers: mocks.loadOffers,
}));
vi.mock('next/navigation', async () => ({
  ...(await vi.importActual<object>('next-router-mock')),
  useSearchParams: () => mocks.search,
}));
vi.mock('next/script', () => ({ default: () => null }));
vi.mock('@/entities/course', () => ({
  repository: {
    getCourseProducts: mocks.getCourseProducts,
    createCourseOrder: vi.fn(),
  },
}));
vi.mock('../api/slice3.repository', () => ({ slice3Repository: {} }));

const EBOOK = [
  { productId: 8, planType: 'SELF_PACED', price: 99000, best: true },
  { productId: 80, planType: 'SELF_PACED', price: 129000 },
];
const PROGRAM = [{ productId: 9, planType: 'MANAGED', price: 280000 }];

const summaryText = () => screen.getByTestId('checkout-summary').textContent;

describe('결제 화면 상품 바꾸기: 전자책 ↔ 58일을 오가도 이름·금액이 비지 않는다 (QA F1, #858 P24)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.loadOffers.mockResolvedValue({
      ebook: { courseId: 1003, productId: 8, price: 99000 },
      program: { courseId: 1004, productId: 9, price: 280000 },
    });
    mocks.getCourseProducts.mockImplementation((courseId: number) =>
      Promise.resolve(courseId === 1003 ? EBOOK : PROGRAM)
    );
  });

  test('T-F1-1 정상: 주소 없이 열면 전자책 이론편 이름과 99,000원이 보인다', async () => {
    mocks.search = new URLSearchParams('p=ebook');
    renderWithProviders(<CheckoutPage />);
    expect(
      await screen.findByText('당신은 1등급을 원하지 않는다 · 이론편')
    ).toBeInTheDocument();
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
  });

  test('T-F1-2 라이브러리 바로 사기: courseId=1003&productId=8 로 열면 이름과 99,000원이 보인다', async () => {
    mocks.search = new URLSearchParams('courseId=1003&productId=8');
    renderWithProviders(<CheckoutPage />);
    expect(
      await screen.findByText('당신은 1등급을 원하지 않는다 · 이론편')
    ).toBeInTheDocument();
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
  });

  test('T-F1-3 재현: 전자책 → 58일 → 전자책으로 주소만 바뀌어도 마지막 상품의 이름·금액이 맞다', async () => {
    mocks.search = new URLSearchParams('p=ebook');
    const view = renderWithProviders(<CheckoutPage />);
    await screen.findByText('당신은 1등급을 원하지 않는다 · 이론편');

    mocks.search = new URLSearchParams('courseId=1004&productId=9');
    view.rerender(<CheckoutPage />);
    expect(await screen.findByText(/58일 프로그램 5기/)).toBeInTheDocument();
    await waitFor(() => expect(summaryText()).toContain('280,000원'));

    mocks.search = new URLSearchParams('courseId=1003&productId=8');
    view.rerender(<CheckoutPage />);
    expect(
      await screen.findByText('당신은 1등급을 원하지 않는다 · 이론편')
    ).toBeInTheDocument();
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
    expect(summaryText()).not.toContain('0원 ');
  });

  test('T-F1-4 거절: 주소의 productId 가 이 강의 상품이 아니면 이 강의의 대표 상품으로 맞춘다(빈 이름·0원 금지)', async () => {
    mocks.search = new URLSearchParams('courseId=1003&productId=9');
    renderWithProviders(<CheckoutPage />);
    expect(
      await screen.findByText('당신은 1등급을 원하지 않는다 · 이론편')
    ).toBeInTheDocument();
    await waitFor(() => expect(summaryText()).toContain('99,000원'));
  });
});
