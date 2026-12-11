import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { MentorGuestGate } from './mentor-guest-gate';

const state = vi.hoisted(() => ({ status: 'unauthenticated' as string }));

vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ status: state.status, member: null }),
}));

describe('비회원 1:1 신청 막힘 (시안 lesson-teacher.html:155, screen-diff G절)', () => {
  beforeEach(() => {
    state.status = 'unauthenticated';
  });

  test('T-LGT-1 비회원이면 신청서 대신 "로그인하면 이어서 볼 수 있어요" 막힘 화면만 보인다', () => {
    render(
      <MentorGuestGate>
        <p>선생님 소개와 신청서</p>
      </MentorGuestGate>
    );
    expect(screen.getByText('로그인하면 이어서 볼 수 있어요')).toBeVisible();
    expect(
      screen.getByText('가입하면 선생님께 신청할 수 있어요')
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: '카카오로 3초 로그인' })
    ).toHaveAttribute('href', '/login');
    expect(
      screen.getByRole('link', { name: '레벨 테스트 먼저 받기' })
    ).toHaveAttribute('href', '/level');
    expect(screen.queryByText('선생님 소개와 신청서')).toBeNull();
  });

  test('T-LGT-2 로그인한 회원은 본문을 그대로 보고, 세션을 확인하는 동안은 아무것도 비치지 않는다', () => {
    state.status = 'authenticated';
    const { unmount } = render(
      <MentorGuestGate>
        <p>선생님 소개와 신청서</p>
      </MentorGuestGate>
    );
    expect(screen.getByText('선생님 소개와 신청서')).toBeVisible();
    unmount();
    state.status = 'loading';
    render(
      <MentorGuestGate>
        <p>선생님 소개와 신청서</p>
      </MentorGuestGate>
    );
    expect(screen.queryByText('선생님 소개와 신청서')).toBeNull();
    expect(screen.queryByTestId('student-gate')).toBeNull();
  });
});
