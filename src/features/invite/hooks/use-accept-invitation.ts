import { useCallback } from 'react';

import { useRouter } from 'next/navigation';

import { studyRoomRepository } from '@/entities/study-room';
import { PUBLIC } from '@/shared/constants';
import { isAxiosError } from 'axios';

/**
 * 보내는 중인 수락 요청. 화면이 다시 붙어 같은 token 을 또 넘겨도 요청은 한 번만 나간다
 * (두 번 나가면 '이미 참여 중' 오류가 성공 화면을 덮는다). 끝나면 지운다.
 */
const inFlight = new Map<
  string,
  ReturnType<typeof studyRoomRepository.student.acceptInvitation>
>();

const requestAccept = (token: string) => {
  const pending = inFlight.get(token);
  if (pending) return pending;
  const request = studyRoomRepository.student
    .acceptInvitation(token)
    .finally(() => inFlight.delete(token));
  inFlight.set(token, request);
  return request;
};

export const useAcceptInvitation = () => {
  const router = useRouter();
  const acceptInvitation = useCallback(
    async (token: string) => {
      try {
        const data = await requestAccept(token);
        router.replace(PUBLIC.CORE.INVITE.SUCCESS(data.studyRoomResponse.id));
      } catch (error) {
        const code = isAxiosError(error)
          ? error.response?.data?.code
          : undefined;
        switch (code) {
          case 'INVITATION_EXPIRED':
            router.replace(PUBLIC.CORE.INVITE.ERROR('EXPIRED_LINK'));
            break;
          case 'DUPLICATED_INVITEE':
            router.replace(PUBLIC.CORE.INVITE.ERROR('ALREADY_PARTICIPATED'));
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
    [router]
  );

  return { acceptInvitation };
};
