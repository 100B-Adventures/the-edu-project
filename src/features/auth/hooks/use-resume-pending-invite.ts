import { useEffect } from 'react';

import {
  CLASS_INVITE_RETURN_PATH,
  INVITE_RETURN_PATH,
  readPendingInvite,
  savePendingInvite,
} from '@/features/invite/lib/pending-invite';
import { PUBLIC } from '@/shared/constants/route';

/**
 * 초대에서 카카오를 눌렀는데 "이메일로 로그인해 주세요"로 돌아온 화면(error)에는 초대 주소가 없다.
 * 적어 둔 초대를 주소에 다시 실어, 이메일 로그인과 세션 확인이 같은 곳으로 돌아가게 한다.
 */
export const useResumePendingInvite = (searchParams: {
  get: (name: string) => string | null;
  toString: () => string;
}) => {
  const resumable =
    !!searchParams.get('error') &&
    !['token', 'redirect', 'from'].some((name) => searchParams.get(name));
  const query = searchParams.toString();

  useEffect(() => {
    const pending = resumable ? readPendingInvite() : null;
    if (!pending) return;
    const next = new URLSearchParams(query);
    // 돌아온 초대장에서 참여하기를 직접 누른다. "돌아오면 참여"는 지운다.
    savePendingInvite({ kind: pending.kind, token: pending.token });
    next.set(
      'redirect',
      pending.kind === 'teacher' ? INVITE_RETURN_PATH : CLASS_INVITE_RETURN_PATH
    );
    window.history.replaceState(null, '', `${PUBLIC.CORE.LOGIN}?${next}`);
  }, [resumable, query]);
};
