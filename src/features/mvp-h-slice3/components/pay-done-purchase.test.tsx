import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { PayDonePage } from './pay-done-page';

const mocks = vi.hoisted(() => ({
  query: '',
  confirmOrder: vi.fn(),
  program: vi.fn(),
  library: vi.fn(),
  receipt: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(mocks.query),
}));
vi.mock('../api/slice3.repository', () => ({
  slice3Repository: {
    confirmOrder: mocks.confirmOrder,
    program: mocks.program,
    library: mocks.library,
  },
}));
vi.mock('@/features/mypage/account-finance/api', () => ({
  getCourseOrderReceiptQuietly: mocks.receipt,
}));

const gtag = vi.fn();
const done = () =>
  screen.findByRole('heading', { name: '58일 프로그램이 시작됐어요' });
const order = { orderId: 41, productId: 2, amount: 280000, status: 'PAID' };

describe('결제 완료 화면의 purchase', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.gtag = gtag;
    // 주소의 금액은 일부러 다르게 둔다. 이벤트 금액은 서버 주문 내역 값이어야 한다.
    mocks.query = 'paymentKey=k&orderId=o&amount=1';
    mocks.confirmOrder.mockResolvedValue({ orderId: 41, status: 'PAID' });
    mocks.program.mockResolvedValue({ status: 'ACTIVE', currentDay: 1 });
    mocks.receipt.mockResolvedValue(order);
  });

  test('서버가 PAID 라고 답하면 서버 금액으로 한 번, 다시 열어도 한 번', async () => {
    const first = render(<PayDonePage />);
    await done();
    await waitFor(() => expect(gtag).toHaveBeenCalledTimes(1));
    first.unmount();
    // 새로고침·뒤로 가기·다른 탭은 같은 주문을 다시 확인한다.
    render(<PayDonePage />);
    await done();
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith(
      'event',
      'purchase',
      expect.objectContaining({ transaction_id: '41', value: 280000 })
    );
  });

  test('승인이 실패하면 보내지 않는다', async () => {
    mocks.confirmOrder.mockRejectedValue(new Error('500'));
    render(<PayDonePage />);
    await screen.findByRole('heading', { name: '결제 확인이 끝나지 않았어요' });
    expect(mocks.receipt).not.toHaveBeenCalled();
    expect(gtag).not.toHaveBeenCalled();
  });

  test('주문 내역을 못 읽어도 화면은 끝까지 간다', async () => {
    mocks.receipt.mockRejectedValue(new Error('500'));
    render(<PayDonePage />);
    await done();
    expect(gtag).not.toHaveBeenCalled();
  });
});
