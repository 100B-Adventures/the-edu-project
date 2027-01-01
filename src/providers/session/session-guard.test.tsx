import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { SessionGuard } from './session-guard';

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  status: 'error' as string,
  expired: false,
  refresh: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({
    status: mocks.status,
    refresh: mocks.refresh,
    expired: mocks.expired,
  }),
}));

afterEach(() => vi.useRealTimers());

describe('세션 보호막 장애 문구(D9-04)', () => {
  test('T-D9-04-1 세션 오류 문구는 흰 글씨가 아니라 본문 토큰 색이고 다시 시도 버튼이 있다', () => {
    mocks.status = 'error';
    render(
      <SessionGuard>
        <div>본문</div>
      </SessionGuard>
    );
    const message = screen.getByText('로그인 정보를 불러오는 데 실패했습니다.');
    expect(message.className).toContain('text-text-main');
    expect(message.className).not.toContain('text-white');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  test('T-D9-04-2 세션 로딩이 5초를 넘으면 오래 걸린다는 안내가 붙는다(시안 E-C1)', () => {
    vi.useFakeTimers();
    mocks.status = 'loading';
    render(
      <SessionGuard>
        <div>본문</div>
      </SessionGuard>
    );
    expect(screen.queryByTestId('session-slow')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(5100);
    });
    expect(screen.getByTestId('session-slow').textContent).toContain(
      '오래 걸리고 있어요'
    );
    expect(
      screen.getByRole('button', { name: '다시 불러오기' })
    ).toBeInTheDocument();
  });

  test('T-D9-04-3 세션이 있으면 본문을 그대로 보인다(거절 경로 아님)', () => {
    mocks.status = 'authenticated';
    render(
      <SessionGuard>
        <div>본문</div>
      </SessionGuard>
    );
    expect(screen.getByText('본문')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('T-D10-03-1 세션 조회가 403 이라 로그인 정보가 없으면 문구와 다시 로그인 버튼이 보이고 누르면 로그인으로 간다', () => {
    mocks.status = 'unauthenticated';
    mocks.expired = true;
    render(
      <SessionGuard>
        <div>본문</div>
      </SessionGuard>
    );
    expect(
      screen.getByText('로그인 정보를 확인할 수 없어요.')
    ).toBeInTheDocument();
    mocks.replace.mockClear();
    fireEvent.click(screen.getByRole('button', { name: '다시 로그인' }));
    expect(mocks.replace).toHaveBeenCalledTimes(1);
  });

  test('T-D10-03-3 쿠키가 없던 로그아웃 상태는 문구 없이 바로 로그인으로 보낸다', () => {
    mocks.status = 'unauthenticated';
    mocks.expired = false;
    mocks.replace.mockClear();
    render(
      <SessionGuard>
        <div>본문</div>
      </SessionGuard>
    );
    expect(screen.queryByText('다시 로그인')).toBeNull();
    expect(mocks.replace).toHaveBeenCalledTimes(1);
  });

  test('T-D10-03-2 로그인된 세션이면 안내 없이 본문만 보인다(거절 경로 아님)', () => {
    mocks.status = 'authenticated';
    render(
      <SessionGuard>
        <div>본문</div>
      </SessionGuard>
    );
    expect(screen.queryByText('다시 로그인')).toBeNull();
    expect(screen.getByText('본문')).toBeInTheDocument();
  });
});

describe('비회원 막힘 뒤 원래 화면(FDD §20.4.8 SH7)', () => {
  test('T-ELM-SH7 현재 경로를 redirect 로 싣고, token 이 있으면 기존 방식 그대로', async () => {
    const { buildGuardLoginUrl } = await import('./session-guard');
    expect(
      buildGuardLoginUrl('/login', '/dashboard/student/review', '?tab=a')
    ).toBe('/login?redirect=%2Fdashboard%2Fstudent%2Freview%3Ftab%3Da');
    expect(buildGuardLoginUrl('/login', '/invite', '?token=abc')).toBe(
      '/login?token=abc'
    );
  });
  test('T-ELM-SH7 거절: 외부·이상한 경로는 싣지 않는다', async () => {
    const { buildGuardLoginUrl } = await import('./session-guard');
    expect(buildGuardLoginUrl('/login', '//evil.com', '')).toBe('/login');
  });
});
