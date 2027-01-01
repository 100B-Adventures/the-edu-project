import { studyRoomRepository } from '@/entities/study-room';
import { InvitationTokenQueryKey } from '@/features/study-rooms/api';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';
import { useMutation, useQueryClient } from '@tanstack/react-query';

export const useToggleInvitation = (
  studyRoomId: number,
  options?: { ownNotice?: boolean }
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
  });
};
