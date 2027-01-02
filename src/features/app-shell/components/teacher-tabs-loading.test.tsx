import { render, renderHook, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { useShellNav } from '../hooks/use-shell-nav';
import { AppTabBar } from './app-tab-bar';

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/teacher',
}));

const rooms = vi.hoisted(() => ({
  isPending: true,
  data: undefined as { id: number }[] | undefined,
}));
vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => rooms,
}));
vi.mock('../hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: undefined }),
}));
vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHShellEnabled: () => true,
  isMvpHSliceEnabled: () => true,
}));

const tabs = () => renderHook(() => useShellNav('ROLE_TEACHER')).result.current;
const LABELS = ['홈', '학생', '교무실', '수업노트', '프로필'];

describe('선생님 휴대폰 하단 메뉴', () => {
  test('T-TAB-1 수업을 불러오는 동안에도 5칸이고, 방 칸은 아직 누르는 링크가 아니다', () => {
    rooms.isPending = true;
    rooms.data = undefined;
    const nav = tabs();
    render(<AppTabBar items={nav.tabs} />);
    expect(screen.getByTestId('odok-tab-bar').children).toHaveLength(5);
    expect(screen.getByTestId('odok-tab-bar').textContent).toBe(
      LABELS.join('')
    );
    // 보조기기는 링크이되 누를 수 없다고 읽는다.
    const waiting = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-disabled') === 'true');
    expect(waiting.map((link) => link.textContent)).toEqual([
      '교무실',
      '수업노트',
    ]);
    for (const link of waiting) expect(link).not.toHaveAttribute('href');
    // 사이드바는 불러오기 전에 방 항목을 만들지 않는다.
    expect(nav.sidebar.map((item) => item.key)).not.toContain('room');
  });

  test('T-TAB-2 불러온 뒤 같은 5칸이 모두 링크다', () => {
    rooms.isPending = false;
    rooms.data = [{ id: 7 }];
    render(<AppTabBar items={tabs().tabs} />);
    expect(screen.getByTestId('odok-tab-bar').textContent).toBe(
      LABELS.join('')
    );
    expect(screen.getAllByRole('link')).toHaveLength(5);
  });

  test('T-TAB-4 처음부터 불러오기에 실패해도 5칸이 남는다', () => {
    rooms.isPending = false;
    rooms.data = undefined;
    render(<AppTabBar items={tabs().tabs} />);
    expect(screen.getByTestId('odok-tab-bar').textContent).toBe(
      LABELS.join('')
    );
  });

  test('T-TAB-3 수업이 없는 선생님에게는 방 칸을 남기지 않는다', () => {
    rooms.isPending = false;
    rooms.data = [];
    render(<AppTabBar items={tabs().tabs} />);
    expect(screen.getAllByRole('link')).toHaveLength(3);
    expect(screen.getByTestId('odok-tab-bar').children).toHaveLength(3);
  });
});
