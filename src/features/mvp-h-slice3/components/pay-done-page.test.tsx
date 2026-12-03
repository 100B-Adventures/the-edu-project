import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { PayDonePage } from './pay-done-page';

const mocks = vi.hoisted(() => ({
  query: '',
  confirmOrder: vi.fn(),
  program: vi.fn(),
  library: vi.fn(),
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

describe('결제 완료(시안 pay-done.html)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query = 'paymentKey=k&orderId=o&amount=280000';
  });

  test('T-PAYDONE-1 승인 확인 뒤 58일은 영수증 카드·단계·다음 카드·서재 링크를 그린다', async () => {
    mocks.confirmOrder.mockResolvedValue({});
    mocks.program.mockResolvedValue({
      courseTitle: '58일 프로그램',
      status: 'ACTIVE',
      currentDay: 1,
    });
    render(<PayDonePage />);
    expect(
      await screen.findByRole('heading', { name: '58일 프로그램이 시작됐어요' })
    ).toBeInTheDocument();
    expect(screen.getByTestId('pay-done-receipt')).toHaveTextContent(
      '280,000원'
    );
    expect(screen.getByTestId('pay-done-steps').children).toHaveLength(3);
    expect(screen.getByRole('link', { name: '1일차 보기' })).toHaveAttribute(
      'href',
      '/dashboard/student/program'
    );
    expect(screen.getByRole('link', { name: '내 서재 보기' })).toHaveAttribute(
      'href',
      '/library'
    );
  });

  test('T-PAYDONE-2 주문 정보가 빠진 주소는 확인 API 를 부르지 않고 오류 화면과 다시 확인 버튼을 보인다', async () => {
    mocks.query = 'amount=280000';
    render(<PayDonePage />);
    expect(
      await screen.findByRole('heading', {
        name: '결제 확인이 끝나지 않았어요',
      })
    ).toBeInTheDocument();
    expect(mocks.confirmOrder).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: '다시 확인' })
    ).toBeInTheDocument();
  });

  test('T-PAYDONE-3 전자책 결제는 서재 열기와 상담 링크를 보인다', async () => {
    mocks.query = 'paymentKey=k&orderId=o&amount=99000&type=ebook';
    mocks.confirmOrder.mockResolvedValue({});
    mocks.library.mockResolvedValue([]);
    render(<PayDonePage />);
    await waitFor(() =>
      expect(screen.getByRole('link', { name: '내 서재 열기' })).toHaveAttribute(
        'href',
        '/library'
      )
    );
    expect(
      screen.getByRole('link', { name: '58일 프로그램 상담 받기' })
    ).toHaveAttribute('href', '/level');
  });
});
