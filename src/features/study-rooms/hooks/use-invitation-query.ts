import { studyRoomRepository } from '@/entities/study-room';
import { InvitationTokenQueryKey } from '@/features/study-rooms/api';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';
import { useQuery } from '@tanstack/react-query';

export const useInvitationQuery = (
  studyRoomId: number,
  /** ownNotice: 실패 안내를 부른 화면이 직접 보인다(공통 알림 끔). */
  options?: { enabled?: boolean; ownNotice?: boolean }
) =>
  useQuery({
    queryKey: InvitationTokenQueryKey.detail(studyRoomId),
    // 알림 방식은 캐시를 가르지 않는 값이라 queryKey 가 아니라 meta 로 넘긴다.
    meta: { ownNotice: options?.ownNotice },
    queryFn: ({ meta }) =>
      studyRoomRepository.teacher.getInvitationToken(
        studyRoomId,
        meta?.ownNotice ? OWN_NOTICE : undefined
      ),
    enabled: options?.enabled,
    retry: 3,
  });
