'use client';

import { useEffect } from 'react';

import { useRouter } from 'next/navigation';

import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';

import { FreeRoom } from './free-room';

const CENTER = 'p-card-pad grid min-h-[50dvh] place-content-center text-center';

/**
 * `/dashboard/student/room` 의 입구. 메뉴는 수업 조회가 끝나기 전에는 이 주소를 가리키므로,
 * 수업이 있으면 그 수업 화면으로 바꿔 연다. 무료 학생 화면은 수업 0개가 확인됐을 때만 보인다.
 */
export const StudentRoomEntry = () => {
  const router = useRouter();
  const query = useShellTrackQuery(true, { fresh: true });
  const roomId = query.data?.primaryStudyRoomId ?? null;
  const paid = query.data?.track === 'PAID';

  useEffect(() => {
    if (roomId === null) return;
    // 교무실(58일)과 스터디룸(1:1)은 메뉴가 가는 곳과 같다(nav-config). 뒤로 가기에는 남기지 않는다.
    router.replace(
      paid ? PRIVATE.ROOM.DETAIL(roomId) : PRIVATE.ROOM.LESSON(roomId)
    );
  }, [roomId, paid, router]);

  if (roomId === null) {
    if (query.isError && !query.isFetching)
      return (
        <div className={CENTER}>
          <p
            className="font-body2-normal text-text-main mb-3"
            role="alert"
          >
            수업 정보를 불러오지 못했어요.
          </p>
          <Button
            variant="outlined"
            size="cta"
            onClick={() => void query.refetch()}
          >
            다시 불러오기
          </Button>
        </div>
      );
    if (query.data && query.isFetchedAfterMount && !query.isFetching)
      return <FreeRoom />;
  }
  return (
    <div
      className={CENTER}
      role="status"
    >
      <p className="font-body2-normal text-text-sub1">
        수업을 불러오고 있어요.
      </p>
    </div>
  );
};
