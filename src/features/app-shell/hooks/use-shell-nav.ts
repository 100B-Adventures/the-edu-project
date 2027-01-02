import { useMemo } from 'react';

import type { StudentTrack } from '@/entities/shell';
import { useTeacherDashboardStudyRoomListQuery } from '@/features/dashboard/hooks/use-teacher-dashboard-query';
import { useHydrated } from '@/shared/hooks/use-hydrated';
import { isMvpHSliceEnabled } from '@/shared/lib/mvp-h-slice';

import { buildShellNav } from '../model/nav-config';
import { useShellTrackQuery } from './use-shell-track';

/** 시안 _shell.js NAV 의 label: 사이드바 로고 아래 역할·유형 부제. */
export const shellSubtitle = (
  role: ShellRole,
  track?: StudentTrack
): string => {
  if (role === 'ROLE_TEACHER') return '선생님';
  if (track === 'PAID') return '58일 프로그램';
  if (track === 'ONE') return '1:1 수업';
  return '혼자 하는 학생';
};

export type ShellRole = 'ROLE_STUDENT' | 'ROLE_TEACHER';

/** 역할·트랙·대표 방으로 사이드바와 하단 탭 항목을 만든다. 데이터가 오기 전에는 방 항목 없이 그린다. */
export const useShellNav = (role: ShellRole) => {
  const isStudent = role === 'ROLE_STUDENT';
  const trackQuery = useShellTrackQuery(isStudent);
  const teacherRooms = useTeacherDashboardStudyRoomListQuery({
    enabled: !isStudent,
  });
  // 서버 HTML 은 선생님 방 목록 없이 그려진다(교무실·수업노트 항목 없음). 하이드레이션 첫 렌더는 서버와 같게 비워 둔다(React #418).
  const hydrated = useHydrated();
  const roomId = isStudent
    ? (trackQuery.data?.primaryStudyRoomId ?? null)
    : hydrated
      ? (teacherRooms.data?.[0]?.id ?? null)
      : null;
  // 목록을 한 번도 못 받았으면(불러오는 중·실패) 5칸을 둔다. 3칸은 수업 0개가 확인됐을 때만이다.
  // 다시 불러오기에 실패하면 직전 목록이 data 에 남는다.
  const roomPending = !isStudent && (!hydrated || !teacherRooms.data);
  const track = trackQuery.data?.track;
  const sliceOneEnabled = isMvpHSliceEnabled();

  // 다시 부르는 동안에는 isError 가 꺼지므로 실패한 적이 있는지로 본다(단추가 사라지면 초점을 잃는다).
  const roomFailed =
    roomPending && hydrated && teacherRooms.errorUpdateCount > 0;
  const refetchRooms = teacherRooms.refetch;

  return useMemo(() => {
    const build = (id: number | null, pending: boolean) =>
      buildShellNav({
        role,
        track,
        roomId: id,
        roomPending: pending,
        sliceOneEnabled,
      });
    const nav = build(roomId, roomPending);
    const retry = (key: string) => async () => {
      const { data } = await refetchRooms();
      const id = data?.[0]?.id;
      const href =
        id === undefined
          ? null
          : (build(id, false).tabs.find((tab) => tab.key === key)?.href ??
            null);
      return { failed: !data, href };
    };
    return {
      ...nav,
      tabs: roomFailed
        ? nav.tabs.map((tab) =>
            tab.pending ? { ...tab, retry: retry(tab.key) } : tab
          )
        : nav.tabs,
      subtitle: shellSubtitle(role, track),
    };
  }, [
    role,
    track,
    roomId,
    roomPending,
    roomFailed,
    refetchRooms,
    sliceOneEnabled,
  ]);
};
