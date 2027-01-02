import { useRouter } from 'next/navigation';

import { repository } from '@/entities/member';
import { clearSessionLeftovers } from '@/features/auth/lib/clear-session-leftovers';
import { dropUnclaimedOf } from '@/features/mvp-h-slice3/model/level-device';
import { useMemberStore } from '@/store';
import { useMutation, useQueryClient } from '@tanstack/react-query';

export const useWithdraw = () => {
  const queryClient = useQueryClient();
  const { clearMember } = useMemberStore();
  const router = useRouter();

  return useMutation({
    mutationFn: repository.member.withdraw,
    onSuccess: () => {
      const leaving = useMemberStore.getState().member;
      if (leaving) dropUnclaimedOf(leaving.id);
      clearMember();
      clearSessionLeftovers();
      queryClient.clear();
      router.replace('/');
    },
  });
};
