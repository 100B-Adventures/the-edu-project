import { fireEvent, render, screen, act } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { SessionGuard } from './session-guard';

const mocks = vi.hoisted(() => ({
  status: 'error' as string,
  refresh: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ status: mocks.status, refresh: mocks.refresh }),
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
    const message = screen.getByText('세션 정보를 불러오는 데 실패했습니다.');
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
});
