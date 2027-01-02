'use client';

import { useEffect } from 'react';

import { useRouter } from 'next/navigation';

import { openTokenPage } from '@/features/invite/lib/open-token-page';
import {
  clearPendingInvite,
  markJoinOnReturn,
  pendingInvitePath,
  readPendingInvite,
} from '@/features/invite/lib/pending-invite';
import { PRIVATE } from '@/shared/constants';

/** 카카오·이메일 로그인에서 돌아온 사람을 보던 초대 화면으로 보낸다. */
export const InviteReturn = () => {
  const router = useRouter();

  useEffect(() => {
    const invite = readPendingInvite();
    // 두 번 붙는 화면(StrictMode)에서 첫 이동을 대시보드 이동이 덮지 않게, 지우기는 초대가 있을 때만 한다.
    if (!invite) {
      const timer = window.setTimeout(
        () => router.replace(PRIVATE.DASHBOARD.INDEX),
        0
      );
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      clearPendingInvite();
      if (invite.join && invite.kind === 'study-room') {
        markJoinOnReturn(invite.token);
      }
      openTokenPage(pendingInvitePath(invite));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [router]);

  return (
    <p className="text-gray-9 font-label-normal p-6 text-center">
      초대 화면으로 돌아가는 중이에요
    </p>
  );
};
