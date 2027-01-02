import { teacherInviteRepository } from '@/entities/teacher-invite';
import {
  ConnectedRooms,
  InviteLink,
  Retry,
  Waiting,
} from '@/features/teacher-invite/components/teacher-link-parts';
import { TEACHER_INVITE_STATE_KEY } from '@/features/teacher-invite/hooks/use-teacher-invite-link';
import { Card } from '@/shared/components/ui';
import { useQuery } from '@tanstack/react-query';

/** "선생님 연결" 칸(시안 3.1.12 me.html Y2·Y3). 연결된 학생에게는 만들기를 보이지 않는다. */
export const StudentTeacherLinkSection = () => {
  const state = useQuery({
    queryKey: TEACHER_INVITE_STATE_KEY,
    queryFn: teacherInviteRepository.state,
  });

  return (
    <Card
      className="gap-block-gap grid"
      data-testid="student-teacher-link-section"
      aria-labelledby="teacher-link-title"
    >
      <h2
        id="teacher-link-title"
        className="text-gray-12 text-lg font-extrabold"
      >
        선생님 연결
      </h2>
      {state.isPending ? (
        <Waiting />
      ) : state.isError ? (
        <Retry onRetry={() => void state.refetch()} />
      ) : state.data.mode === 'CONNECTED' ? (
        <ConnectedRooms />
      ) : (
        <InviteLink surface="my_page" />
      )}
    </Card>
  );
};
