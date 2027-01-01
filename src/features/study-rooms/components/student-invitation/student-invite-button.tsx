'use client';

import { Button, type ButtonProps } from '@/shared/components/ui/button';

import { useStudentInvite } from './use-student-invite';

/** 누르면 지금 수업이 골라진 초대 창이 열리는 단추. */
export const StudentInviteButton = ({
  studyRoomId,
  ...props
}: Omit<ButtonProps, 'onClick'> & { studyRoomId: number }) => {
  const { openInvite, inviteDialog } = useStudentInvite();
  return (
    <>
      <Button
        {...props}
        onClick={() => openInvite(studyRoomId)}
      >
        학생 초대
      </Button>
      {inviteDialog}
    </>
  );
};
