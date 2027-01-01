import { http } from '@/shared/api/http/http.transport';
import { installHttpInterceptors } from '@/shared/api/http/interceptors';
import { render, screen, waitFor } from '@testing-library/react';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { PayDonePage } from './pay-done-page';

/*
 * 결제 완료 화면의 측정용 주문 조회는 실패해도 아무것도 보이지 않아야 한다(코드 리뷰 B1).
 * 공통 인터셉터와 실제 조회 함수를 그대로 태우고 전송 단계(adapter)만 바꾼다.
 */
const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('@/shared/lib', async (original) => ({
  ...(await original<typeof import('@/shared/lib')>()),
  ShowErrorToast: mocks.toast,
}));
vi.mock('@/shared/api/http/refresh', () => ({
  ensureRefreshSession: mocks.refresh,
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () =>
    new URLSearchParams('paymentKey=k&orderId=o&amount=280000'),
}));
vi.mock('../api/slice3.repository', () => ({
  slice3Repository: {
    confirmOrder: () => Promise.resolve({ orderId: 41, status: 'PAID' }),
    program: () => Promise.resolve({ status: 'ACTIVE', currentDay: 1 }),
    library: vi.fn(),
  },
}));

const failWith = (status: number | null) =>
  vi.fn((config: InternalAxiosRequestConfig) =>
    Promise.reject(
      new AxiosError(
        'fail',
        status === null ? 'ERR_NETWORK' : 'ERR_BAD_RESPONSE',
        config,
        {},
        status === null
          ? undefined
          : { status, statusText: '', headers: {}, config, data: {} }
      )
    )
  );

const originalAdapter = http.private.defaults.adapter;
const here = window.location.href;
let eject: () => void;

beforeEach(() => {
  mocks.toast.mockReset();
  mocks.refresh.mockReset();
  mocks.refresh.mockRejectedValue(new Error('refresh 401'));
  window.localStorage.clear();
  window.gtag = vi.fn();
  vi.stubGlobal('location', {
    href: here,
    pathname: '/pay-done',
    search: '',
    origin: 'http://localhost:3000',
  });
  eject = installHttpInterceptors();
});
afterEach(() => {
  eject();
  http.private.defaults.adapter = originalAdapter;
  vi.unstubAllGlobals();
});

describe('결제 완료 화면: 측정용 주문 조회 실패', () => {
  test.each([
    ['네트워크 오류', null],
    ['500', 500],
    ['403', 403],
    ['401(갱신 실패)', 401],
  ])('%s 면 알림 0, 이동 0, 완료 글 그대로', async (_, status) => {
    const adapter = failWith(status);
    http.private.defaults.adapter = adapter;
    render(<PayDonePage />);
    expect(
      await screen.findByRole('heading', {
        name: '58일 프로그램이 시작됐어요',
      })
    ).toBeVisible();
    await waitFor(() => expect(adapter).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(window.location.href).toBe(here);
    expect(window.gtag).not.toHaveBeenCalled();
  });
});
