import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StudentPointBalance } from './student-point-balance';

const mocks = vi.hoisted(() => ({
  wallet: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('@/features/point/hooks/use-point', () => ({
  useMyPointWalletQuery: () => mocks.wallet(),
}));

describe('S13 마이페이지 포인트 잔액', () => {
  beforeEach(() => {
    mocks.refetch.mockReset();
  });

  it('서버가 반환한 포인트 잔액을 그대로 표시한다', () => {
    mocks.wallet.mockReturnValue({
      data: { balance: 1234, transactions: [] },
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });

    render(<StudentPointBalance />);

    expect(screen.getByText('1,234 포인트')).toBeVisible();
  });

  it('잔액 0을 정상 값으로 표시한다', () => {
    mocks.wallet.mockReturnValue({
      data: { balance: 0, transactions: [] },
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });

    render(<StudentPointBalance />);

    expect(screen.getByText('0 포인트')).toBeVisible();
    expect(screen.queryByText('포인트 잔액을 불러오지 못했어요.')).toBeNull();
  });

  it('조회 오류를 0으로 꾸미지 않고 사용자가 다시 불러올 수 있다', () => {
    mocks.wallet.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: mocks.refetch,
    });

    render(<StudentPointBalance />);

    expect(screen.queryByText('0 포인트')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '포인트 다시 불러오기' }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });
});
