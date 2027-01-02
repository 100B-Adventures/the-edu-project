import { useCallback } from 'react';

import { useRouter } from 'next/navigation';

import { shellKeys } from '@/entities/shell';
import { studyRoomRepository } from '@/entities/study-room';
import { lessonPathOf } from '@/features/invite/lib/lesson-path';
import { rememberJustConnected } from '@/features/study-room-join/model/just-connected';
import { PUBLIC } from '@/shared/constants';
import { toPublicTeacherName } from '@/shared/constants/teacher-brand';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

/**
 * 보내는 중인 수락 요청. 화면이 다시 붙어 같은 token 을 또 넘겨도 요청은 한 번만 나간다
 * (두 번 나가면 '이미 참여 중' 오류가 성공 화면을 덮는다). 끝나면 지운다.
 */
const inFlight = new Map<
  string,
  ReturnType<typeof studyRoomRepository.student.acceptInvitation>
>();

export const requestAcceptInvitation = (
  token: string,
  memberId?: number,
  config?: { ownNotice?: boolean }
) => {
  const key = `${memberId ?? ''}:${token}`;
  const pending = inFlight.get(key);
  if (pending) return pending;
  const request = studyRoomRepository.student
    .acceptInvitation(token, config)
    .finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
};

export const useAcceptInvitation = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const acceptInvitation = useCallback(
    async (token: string, memberId?: number) => {
      try {
        const data = await requestAcceptInvitation(token);
        const { id, teacherName } = data.studyRoomResponse;
        if (memberId !== undefined) {
          rememberJustConnected({
            memberId,
            studyRoomId: id,
            teacherName: toPublicTeacherName(teacherName),
          });
        }
        // 수업이 생기면 학생 구분(혼자, 수업)이 바뀐다.
        void queryClient.invalidateQueries({ queryKey: shellKeys.track() });
        router.replace(lessonPathOf(id));
      } catch (error) {
        const code = isAxiosError(error)
          ? error.response?.data?.code
          : undefined;
        switch (code) {
          case 'INVITATION_EXPIRED':
          // 수락하는 사이 수업이 사라졌다. 다시 열어도 되지 않는다.
          case 'STUDY_ROOM_NOT_EXIST':
            router.replace(PUBLIC.CORE.INVITE.ERROR('EXPIRED_LINK'));
            break;
          case 'DUPLICATED_INVITEE':
            router.replace(PUBLIC.CORE.INVITE.ERROR('ALREADY_PARTICIPATED'));
            break;
          case 'STUDY_ROOM_CLOSED':
            router.replace(PUBLIC.CORE.INVITE.ERROR('CLOSED'));
            break;
          case 'STUDY_ROOM_CAPACITY_EXCEEDED':
            router.replace(
              PUBLIC.CORE.INVITE.ERROR('STUDY_ROOM_CAPACITY_EXCEEDED')
            );
            break;
          default:
            router.replace(PUBLIC.CORE.INVITE.ERROR('INVALID_LINK', token));
            break;
        }
      }
    },
    [router, queryClient]
  );

  return { acceptInvitation };
};
