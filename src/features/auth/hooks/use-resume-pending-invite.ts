import { useEffect } from 'react';

import {
  INVITE_RETURN_PATH,
  readPendingInvite,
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
    if (pending.kind === 'teacher') next.set('redirect', INVITE_RETURN_PATH);
    else next.set('token', pending.token);
    window.history.replaceState(null, '', `${PUBLIC.CORE.LOGIN}?${next}`);
  }, [resumable, query]);
};
