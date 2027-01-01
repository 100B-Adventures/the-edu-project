'use client';

import { useEffect } from 'react';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { useTeacherStudyRoomsQuery } from '@/features/study-rooms/hooks';

const PARAM = 'inviteStudyRoomId';

const InviteParamRoom = ({
  value,
  onOpen,
}: {
  value: string;
  onOpen: (studyRoomId: number) => void;
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const rooms = useTeacherStudyRoomsQuery();

  useEffect(() => {
    if (!rooms.data) return;
    // 양의 정수이고 내 수업일 때만 연다. 그 밖은 오류 글 없이 학생 현황만 보인다.
    const room = /^[1-9]\d*$/.test(value)
      ? rooms.data.find((item) => item.id === Number(value))
      : undefined;
    if (room) onOpen(room.id);
    const rest = new URLSearchParams(params.toString());
    rest.delete(PARAM);
    const query = rest.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }, [rooms.data, value, onOpen, params, pathname, router]);

  return null;
};

/** `?inviteStudyRoomId=` 로 들어오면 그 수업의 초대 창을 연다(자리 없음 알림의 주소). */
export const InviteParamOpener = ({
  onOpen,
}: {
  onOpen: (studyRoomId: number) => void;
}) => {
  const value = useSearchParams()?.get(PARAM);
  return value === null || value === undefined ? null : (
    <InviteParamRoom
      value={value}
      onOpen={onOpen}
    />
  );
};
