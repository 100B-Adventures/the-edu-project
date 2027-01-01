import { renderWithProviders } from '@/tests/utils';
import { configure, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { CheckoutPage } from './checkout-pages';

// checkout-pages.test.tsx 와 같은 이유: CI 병렬 실행에서 findBy 기본 1초가 모자란다.
configure({ asyncUtilTimeout: 5000 });

const mocks = vi.hoisted(() => ({
  getCourseProducts: vi.fn(),
  createCourseOrder: vi.fn(),
  loadOffers: vi.fn(),
  trackViewItem: vi.fn(),
  trackBeginCheckout: vi.fn(),
}));

vi.mock('@/providers/session/session-context', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/providers/session/session-context')
  >()),
  useSession: () => ({ status: 'authenticated' }),
}));
vi.mock('@/shared/lib/analytics/funnel', () => ({
  trackViewItem: mocks.trackViewItem,
  trackBeginCheckout: mocks.trackBeginCheckout,
}));
vi.mock('../hooks/use-sales-offers', () => ({
  loadSalesOffers: mocks.loadOffers,
}));
vi.mock('next/navigation', async () => ({
  ...(await vi.importActual<object>('next-router-mock')),
  useSearchParams: () => new URLSearchParams('courseId=7&productId=71'),
}));
vi.mock('next/script', () => ({ default: () => null }));
vi.mock('@/entities/course', () => ({
  repository: {
    getCourseProducts: mocks.getCourseProducts,
    createCourseOrder: mocks.createCourseOrder,
  },
}));
vi.mock('../api/slice3.repository', () => ({
  slice3Repository: { library: vi.fn() },
}));

const pay = () => screen.findByRole('button', { name: '280,000원 결제하기' });

describe('결제 화면의 측정 이벤트', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_TOSS_CLIENT_KEY', 'test_ck_unit');
    mocks.trackViewItem.mockReset();
    mocks.trackBeginCheckout.mockReset();
    mocks.loadOffers.mockResolvedValue({ program: null, ebook: null });
    mocks.getCourseProducts.mockResolvedValue([
      { productId: 71, planType: 'MANAGED', price: 280000 },
    ]);
    mocks.createCourseOrder.mockReset();
    mocks.createCourseOrder.mockResolvedValue({
      orderId: 5,
      orderKey: 'ORD-5',
      amount: 280000,
      currency: 'KRW',
      courseTitle: '58일 프로그램 4기',
      planType: 'MANAGED',
    });
  });
  afterEach(() => vi.unstubAllEnvs());

  test('주문이 만들어지면 begin_checkout 을 한 번 보낸다', async () => {
    renderWithProviders(<CheckoutPage />);
    const button = await pay();
    await waitFor(() => expect(button).toBeEnabled());
    expect(mocks.trackBeginCheckout).not.toHaveBeenCalled();
    fireEvent.click(button);
    await waitFor(() =>
      expect(mocks.trackBeginCheckout).toHaveBeenCalledTimes(1)
    );
    expect(mocks.trackBeginCheckout).toHaveBeenCalledWith(5, {
      productId: 71,
      price: 280000,
      planType: 'MANAGED',
    });
    await waitFor(() => expect(button).toBeEnabled());
    expect(mocks.trackBeginCheckout).toHaveBeenCalledTimes(1);
  });

  test('주문 생성이 실패하면 begin_checkout 을 보내지 않는다', async () => {
    mocks.createCourseOrder.mockRejectedValue(new Error('x'));
    renderWithProviders(<CheckoutPage />);
    const button = await pay();
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(
      await screen.findByText(/결제가 끝나지 않았어요/)
    ).toBeInTheDocument();
    expect(mocks.trackBeginCheckout).not.toHaveBeenCalled();
  });

  test('상품을 읽으면 view_item 을 결제 화면 이름으로 보낸다', async () => {
    renderWithProviders(<CheckoutPage />);
    await pay();
    await waitFor(() =>
      expect(mocks.trackViewItem).toHaveBeenCalledWith(
        'checkout',
        expect.objectContaining({ productId: 71, price: 280000 })
      )
    );
    expect(mocks.trackViewItem).toHaveBeenCalledTimes(1);
  });

  test('상품을 못 읽으면 view_item 을 보내지 않는다', async () => {
    mocks.getCourseProducts.mockRejectedValue(new Error('x'));
    renderWithProviders(<CheckoutPage />);
    await waitFor(() => expect(mocks.getCourseProducts).toHaveBeenCalled());
    await expect(pay()).rejects.toThrow();
    expect(mocks.trackViewItem).not.toHaveBeenCalled();
  }, 15000);
});
