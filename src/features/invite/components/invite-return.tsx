'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import {
  INVITE_BUTTON_CLASS,
  InviteColumn,
  InviteNotice,
} from '@/features/invite/components/invite-layout';
import { INVITE_COPY } from '@/features/invite/constants/invite-copy';
import { openTokenPage } from '@/features/invite/lib/open-token-page';
import {
  clearPendingInvite,
  markJoinOnReturn,
  pendingInvitePath,
  readPendingInvite,
} from '@/features/invite/lib/pending-invite';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';

/** 카카오·이메일 로그인에서 돌아온 사람을 보던 초대 화면으로 보낸다. */
export const InviteReturn = () => {
  const [lost, setLost] = useState(false);
  const sent = useRef(false);

  useEffect(() => {
    // 두 번 붙는 화면(StrictMode)에서 지운 초대를 잃은 것으로 보지 않게, 보낸 뒤에는 다시 읽지 않는다.
    if (sent.current) return;
    const invite = readPendingInvite();
    const timer = window.setTimeout(() => {
      // 30분이 지났거나 다른 브라우저면 적어 둔 초대가 없다.
      if (!invite) return setLost(true);
      sent.current = true;
      clearPendingInvite();
      // 카카오를 그만둔 탭에서 다른 사람이 이메일로 로그인해 와도 앞 사람의 뜻으로 참여하지 않는다.
      const viaKakao =
        new URLSearchParams(window.location.search).get('via') === 'kakao';
      if (viaKakao && invite.join && invite.kind === 'study-room') {
        markJoinOnReturn(invite.token);
      }
      openTokenPage(pendingInvitePath(invite));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (lost) {
    return (
      <InviteColumn>
        <InviteNotice {...INVITE_COPY.lost} />
        <Button
          asChild
          variant="primary"
          size="none"
          className={INVITE_BUTTON_CLASS}
        >
          <Link href={PRIVATE.DASHBOARD.INDEX}>오독공 홈으로</Link>
        </Button>
      </InviteColumn>
    );
  }

  return (
    <p className="text-gray-9 font-label-normal p-6 text-center">
      초대 화면으로 돌아가는 중이에요
    </p>
  );
};
