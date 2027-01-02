import { useEffect, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { shellKeys } from '@/entities/shell';
import { studyRoomsQueryKey } from '@/entities/study-room/infrastructure/room.keys';
import { lessonPathOf } from '@/features/invite/lib/lesson-path';
import { savePendingInvite } from '@/features/invite/lib/pending-invite';
import { rememberJustConnected } from '@/features/study-room-join/model/just-connected';
import { toPublicTeacherName } from '@/shared/constants/teacher-brand';
import { AuthError } from '@/shared/lib/error';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import { requestAcceptInvitation } from './use-accept-invitation';

export type JoinState =
  | 'idle'
  | 'busy'
  | 'fail'
  | 'in'
  | 'full'
  | 'closed'
  | 'off'
  | 'revoked';

/** 서버가 참여(POST …/respond)에서 내는 코드와 초대장 상태. 그 밖은 같은 자리에서 다시 누른다. */
const JOIN_FAILURE: Record<string, JoinState> = {
  INVITATION_EXPIRED: 'off',
  STUDY_ROOM_NOT_EXIST: 'off',
  DUPLICATED_INVITEE: 'in',
  STUDY_ROOM_CAPACITY_EXCEEDED: 'full',
  STUDY_ROOM_CLOSED: 'closed',
  ACCOUNT_REVOKED: 'revoked',
};

const isSessionLost = (error: unknown) =>
  error instanceof AuthError ||
  (isAxiosError(error) && error.response?.status === 401);

/**
 * 초대장 화면의 참여하기. 결과를 다른 주소로 옮기지 않고 그 자리에 남긴다.
 * 결과는 누른 회원의 것이다. 응답이 늦게 와서 화면을 떠났거나 회원이 바뀌었으면 버린다.
 */
export const useJoinInvitation = (
  token: string,
  memberId: number | undefined,
  onSessionLost: () => void
) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [result, setResult] = useState<{
    memberId: number;
    state: JoinState;
  } | null>(null);
  const currentMember = useRef(memberId);
  const pendingMember = useRef<number | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    currentMember.current = memberId;
  }, [memberId]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const join = async () => {
    if (memberId === undefined || pendingMember.current === memberId) return;
    pendingMember.current = memberId;
    setResult({ memberId, state: 'busy' });
    const stale = () => !mounted.current || currentMember.current !== memberId;
    try {
      // 실패는 초대장 안에서 알린다. 공통 안내를 겹쳐 띄우지 않는다.
      const data = await requestAcceptInvitation(token, memberId, {
        ownNotice: true,
      });
      if (stale()) return;
      // 받은 요청 화면과 같이, 수업 화면에서 "○○ 선생님과 연결됐어요"를 한 번 보인다.
      rememberJustConnected({
        memberId,
        studyRoomId: data.studyRoomResponse.id,
        teacherName: toPublicTeacherName(data.studyRoomResponse.teacherName),
      });
      void queryClient.invalidateQueries({ queryKey: studyRoomsQueryKey.all });
      // 수업이 생기면 학생 구분(혼자, 수업)이 바뀐다. 메뉴가 옛 값을 5분 들고 있지 않게 한다.
      void queryClient.invalidateQueries({ queryKey: shellKeys.track() });
      router.replace(lessonPathOf(data.studyRoomResponse.id));
    } catch (error) {
      if (isSessionLost(error)) {
        // 로그인 화면으로 옮겨 가도 잃지 않게 먼저 적는다. 토큰은 주소에 싣지 않는다.
        savePendingInvite({ kind: 'study-room', token });
        if (stale()) return;
        pendingMember.current = null;
        setResult(null);
        onSessionLost();
        return;
      }
      if (stale()) return;
      pendingMember.current = null;
      const code = isAxiosError(error) ? error.response?.data?.code : undefined;
      setResult({ memberId, state: JOIN_FAILURE[code] ?? 'fail' });
    }
  };

  return {
    state: result && result.memberId === memberId ? result.state : 'idle',
    join,
  };
};
