import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CheckoutSummary } from './checkout-summary';

const renderSummary = () =>
  render(
    <CheckoutSummary
      amount={99000}
      busy={false}
      disabled={false}
      digital
      agreed
      onAgreeChange={vi.fn()}
      onSubmit={vi.fn()}
    />
  );

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('결제 화면 시험 환경 안내', () => {
  it('T-CHK-TEST-1 토스 시험 키를 쓰는 빌드에서는 안내가 보인다', () => {
    vi.stubEnv('NEXT_PUBLIC_TOSS_CLIENT_KEY', 'test_ck_unit');
    renderSummary();
    expect(screen.getByTestId('checkout-test-note')).toBeInTheDocument();
  });

  it.each(['live_ck_unit', ''])(
    'T-CHK-TEST-2 시험 키가 아니면(%s) 안내가 없다',
    (key) => {
      vi.stubEnv('NEXT_PUBLIC_TOSS_CLIENT_KEY', key);
      renderSummary();
      expect(screen.queryByTestId('checkout-test-note')).toBeNull();
      expect(screen.queryByText(/시험 환경/)).toBeNull();
    }
  );

  it('T-CHK-AGREE 동의는 처음부터 켜진 체크박스이고 이름은 그대로다', () => {
    renderSummary();
    expect(
      screen.getByRole('checkbox', {
        name: '환불 안내 동의',
      })
    ).toBeChecked();
  });
});
