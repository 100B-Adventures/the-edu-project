/** @vitest-environment jsdom */
import { renderToString } from 'react-dom/server';

import { describe, expect, it, vi } from 'vitest';

import { useShellNav } from './use-shell-nav';

vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({ data: [{ id: 799 }] }),
}));
vi.mock('./use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: undefined }),
}));

const Probe = () => {
  const nav = useShellNav('ROLE_TEACHER');
  return <p>{JSON.stringify(nav)}</p>;
};

describe('useShellNav 하이드레이션', () => {
  it('T-HYD-3 선생님 방 목록이 이미 캐시에 있어도 서버/하이드레이션 첫 렌더 사이드바에는 방 항목(799)이 없다(#418 방지)', () => {
    expect(renderToString(<Probe />)).not.toContain('799');
  });
});
