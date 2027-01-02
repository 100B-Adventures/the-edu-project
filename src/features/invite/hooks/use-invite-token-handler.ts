import { useEffect } from 'react';

import { useSearchParams } from 'next/navigation';

import { openTokenPage } from '@/features/invite/lib/open-token-page';
import { pendingInvitePath } from '@/features/invite/lib/pending-invite';

/**
 * 대시보드 주소에 실려 온 초대(옛 화면의 카카오 콜백 포함)는 초대장으로 보낸다.
 * 참여하면 선생님이 노트와 풀이를 보므로, 여기서 대신 참여하지 않는다.
 */
export const useInviteTokenHandler = () => {
  const token = useSearchParams().get('token');

  useEffect(() => {
    if (!token) return;
    openTokenPage(pendingInvitePath({ kind: 'study-room', token }));
  }, [token]);

  return { isProcessing: !!token };
};
