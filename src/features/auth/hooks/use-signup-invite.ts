import { useEffect, useState } from 'react';

import { teacherInviteRepository } from '@/entities/teacher-invite';
import { useInvitation } from '@/features/invite/hooks/use-invitation';
import {
  CLASS_INVITE_RETURN_PATH,
  INVITE_RETURN_PATH,
  clearPendingInvite,
  pendingInvitePath,
  readPendingInvite,
} from '@/features/invite/lib/pending-invite';
import { toPublicTeacherName } from '@/shared/constants/teacher-brand';
import { withTeacherTitle } from '@/shared/lib/teacher-title';
import { useQuery } from '@tanstack/react-query';

/**
 * 초대를 타고 온 가입(시안 pub.signup from=invite·tinvite).
 * 수업 링크는 주소의 token, 학생이 보낸 선생님 초대는 돌아갈 곳이 INVITE_RETURN_PATH 일 때 적어 둔 토큰이다.
 */
export const useSignupInvite = (
  urlRoomToken: string | null,
  returnPath: string | null
) => {
  const classReturn = returnPath === CLASS_INVITE_RETURN_PATH;
  const returning = classReturn || returnPath === INVITE_RETURN_PATH;
  const [teacherToken, setTeacherToken] = useState<string | null>(null);
  // 다른 브라우저, 30분 경과, 저장소 차단이면 적어 둔 초대가 없다. 그래도 선생님 초대를 타고 온 것은 주소로 안다.
  const [lost, setLost] = useState(false);
  const [pendingRoomToken, setPendingRoomToken] = useState<string | null>(null);
  useEffect(() => {
    const kind = classReturn ? 'study-room' : 'teacher';
    const pending = returning ? readPendingInvite() : null;
    const token = pending?.kind === kind ? pending.token : null;
    setTeacherToken(classReturn ? null : token);
    setPendingRoomToken(classReturn ? token : null);
    setLost(returning && !token);
  }, [returning, classReturn]);
  const studyRoomToken = urlRoomToken ?? pendingRoomToken;

  const room = useInvitation(studyRoomToken);
  const teacherInvite = useQuery({
    queryKey: ['teacher-invite', teacherToken],
    queryFn: () => teacherInviteRepository.preview(teacherToken!),
    enabled: !!teacherToken,
    retry: false,
  });

  const studentName = teacherInvite.data?.studentName;
  const teacherName = room.data?.teacherName
    ? withTeacherTitle(toPublicTeacherName(room.data.teacherName))
    : null;

  /** 초대가 정하는 유형. 다른 유형을 골라도 가입은 막지 않는다. */
  const expectedRole =
    studyRoomToken || classReturn
      ? ('ROLE_STUDENT' as const)
      : teacherToken || lost
        ? ('ROLE_TEACHER' as const)
        : null;

  return {
    expectedRole,
    lead: studyRoomToken
      ? teacherName && `가입하면 ${teacherName} 수업에 바로 연결돼요.`
      : lost
        ? '가입을 끝내고, 받았던 초대 링크를 다시 열어 주세요.'
        : studentName && `가입하면 ${studentName} 학생의 초대로 돌아가요.`,
    mismatch: studyRoomToken
      ? `학생으로 가입해야 ${teacherName ?? '선생님'} 수업에 참여할 수 있어요`
      : `선생님으로 가입해야 ${studentName ? `${studentName} ` : ''}학생의 초대를 수락할 수 있어요`,
    /** 선생님 초대로 왔으면 적어 둔 초대를 지우고 돌아갈 주소를 준다. */
    takeTeacherInvitePath: () => {
      if (!teacherToken) return null;
      clearPendingInvite();
      return pendingInvitePath({ kind: 'teacher', token: teacherToken });
    },
  };
};
