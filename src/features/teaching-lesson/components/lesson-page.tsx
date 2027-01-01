'use client';

import { useEffect, useState } from 'react';

import { JustConnectedNotice } from '@/features/study-room-join/components/just-connected-notice';
import { Skeleton } from '@/shared/components/loading';
import { EmptyState } from '@/shared/components/ui';
import { useRole } from '@/shared/hooks/use-role';

import { StudentLesson } from './student-lesson';
import { TeacherLesson } from './teacher-lesson';

type LessonPageProps = { studyRoomId: number };

export const LessonPage = ({ studyRoomId }: LessonPageProps) => {
  const { role, isLoading } = useRole();
  // 서버 렌더와 브라우저 첫 렌더가 같도록, 마운트 전에는 항상 같은 스켈레톤을 그린다.
  // useRole 은 캐시된 세션을 initialData 로 즉시 돌려줘서 첫 렌더부터 역할 화면이 나올 수 있다.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted || isLoading) {
    return <Skeleton.Block className="h-60 w-full" />;
  }
  // 선생님과 학생만 이 화면을 쓴다. 학부모·관리자·역할을 못 읽은 경우를 학생 화면으로 보내면
  // 학생 전용 API 가 403 으로 떨어지는 빈 화면이 되므로, 처음부터 막고 이유를 말한다(교차 리뷰 P2-3).
  if (role !== 'ROLE_TEACHER' && role !== 'ROLE_STUDENT') {
    return (
      <EmptyState
        title="이 화면은 선생님과 학생만 볼 수 있어요"
        description="계정 역할을 확인하지 못했거나 권한이 없어요."
      />
    );
  }
  return (
    <div className="gap-section-gap flex flex-col">
      {role === 'ROLE_TEACHER' ? (
        <TeacherLesson studyRoomId={studyRoomId} />
      ) : (
        <>
          <JustConnectedNotice studyRoomId={studyRoomId} />
          <StudentLesson studyRoomId={studyRoomId} />
        </>
      )}
    </div>
  );
};
