'use client';

import { useCallback, useState } from 'react';

import { StudentInviteDialog } from './student-invite-dialog';

/** 입구가 여럿인 화면이 쓰는 초대 창 하나. `openInvite(수업)` 으로 연다. */
export const useStudentInvite = () => {
  const [target, setTarget] = useState<{ studyRoomId?: number } | null>(null);
  const openInvite = useCallback(
    (studyRoomId?: number) => setTarget({ studyRoomId }),
    []
  );
  const inviteDialog = target && (
    <StudentInviteDialog
      initialStudyRoomId={target.studyRoomId}
      onClose={() => setTarget(null)}
    />
  );
  return { openInvite, inviteDialog };
};
