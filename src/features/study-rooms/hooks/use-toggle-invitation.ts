import { studyRoomRepository } from '@/entities/study-room';
import { InvitationTokenQueryKey } from '@/features/study-rooms/api';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';
import { useMutation, useQueryClient } from '@tanstack/react-query';

export const useToggleInvitation = (
  studyRoomId: number,
  /** onError: 부른 화면이 닫힌 뒤에도 불린다(mutate 에 넘긴 것은 안 불린다). */
  options?: { ownNotice?: boolean; onError?: () => void }
) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) =>
      studyRoomRepository.teacher.toggleInvitation(
        studyRoomId,
        enabled,
        options?.ownNotice ? OWN_NOTICE : undefined
      ),
    onSuccess: (data) => {
      qc.setQueryData(InvitationTokenQueryKey.detail(studyRoomId), data);
    },
    onError: options?.onError,
  });
};
