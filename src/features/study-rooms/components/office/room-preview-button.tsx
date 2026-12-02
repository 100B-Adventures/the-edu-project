'use client';

import { useEffect, useState } from 'react';

import { useRouter } from 'next/navigation';

import { Button } from '@/shared/components/ui/button';
import { useMemberStore } from '@/store';
import { SwitchCamera } from 'lucide-react';

/**
 * 선생님의 "프리뷰"(학생 눈으로 보기). 교무실 틀로 바뀌며 옛 방 머리(BaseHeader)와 함께 사라졌던 기능을 되살린다.
 * 눌린 즉시 "여는 중" 으로 바뀌고, 내 정보(teacherId)가 갖춰지는 대로 프리뷰 화면으로 이동한다.
 */
export const RoomPreviewButton = ({ studyRoomId }: { studyRoomId: number }) => {
  const router = useRouter();
  const teacherId = useMemberStore((s) => s.member?.id);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (!opening) return;
    if (teacherId !== undefined) {
      router.push(`/study-room-preview/${studyRoomId}/${teacherId}`);
    }
    const timer = window.setTimeout(() => setOpening(false), 15000);
    return () => window.clearTimeout(timer);
  }, [opening, studyRoomId, teacherId, router]);

  return (
    <Button
      type="button"
      variant="outlined"
      size="compact"
      data-testid="room-preview-button"
      aria-busy={opening}
      onClick={() => setOpening(true)}
    >
      <SwitchCamera
        aria-hidden
        className="size-4"
      />
      {opening ? '여는 중' : '프리뷰'}
    </Button>
  );
};
