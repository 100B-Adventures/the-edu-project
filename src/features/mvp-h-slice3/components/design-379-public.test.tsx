import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CheckoutCouponBox } from './checkout-coupon';
import { DeclarationPage } from './community-declaration-page';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/features/app-shell/model/shell-sub', () => ({
  useShellSub: () => undefined,
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: null, status: 'unauthenticated' }),
}));
vi.mock('./declaration/declaration-list', () => ({
  DeclarationList: () => null,
}));
vi.mock('./declaration/declaration-tabs', () => ({
  DeclarationTabs: () => null,
}));

const coupon = (state: Parameters<typeof CheckoutCouponBox>[0]['state']) => (
  <CheckoutCouponBox
    value=""
    state={state}
    reissueNote=""
    onChange={() => undefined}
    onApply={() => undefined}
    onReissue={() => undefined}
  />
);

describe('시안 3.1.9 대조(출시 후보 379aa11) 공개 화면', () => {
  it('T-379-CPN-1 쿠폰 안내 뒤 실전편 받기는 전자책 화면으로 가는 링크다', () => {
    render(coupon({ kind: 'none' }));
    expect(screen.getByRole('link', { name: '실전편 받기' })).toHaveAttribute(
      'href',
      '/ebook'
    );
  });

  it('T-379-CPN-2 거절: 쿠폰이 적용된 뒤에는 실전편 받기가 없다', () => {
    render(coupon({ kind: 'ok' }));
    expect(screen.queryByRole('link', { name: '실전편 받기' })).toBeNull();
  });

  it('T-379-DCL-5 비회원 칸은 제목과 전체 폭 가입 단추를 보인다', () => {
    render(<DeclarationPage />);
    const guest = screen.getByTestId('declare-guest');
    expect(
      screen.getByRole('heading', { name: '내 자기선언 올리기' })
    ).toBeInTheDocument();
    expect(guest).toContainElement(
      screen.getByRole('link', { name: '가입하기' })
    );
    expect(screen.getByRole('link', { name: '가입하기' })).toHaveClass(
      'w-full'
    );
  });
});
