import { useRef } from 'react';

import { useSession } from '@/providers/session/session-context';

/**
 * 화면이 떠 있는 채 다른 계정으로 바뀐 횟수. 화면의 key 로 써서 앞 계정의 획·사진·메시지를 모두 버린다.
 * 회원을 처음 알게 되는 것(없음 -> 있음)은 바뀐 것이 아니다.
 */
export const useMemberSwitchCount = () => {
  const memberId = useSession().member?.id;
  const seenRef = useRef<number | undefined>(undefined);
  const countRef = useRef(0);
  if (memberId != null) {
    if (seenRef.current != null && seenRef.current !== memberId) {
      countRef.current += 1;
    }
    seenRef.current = memberId;
  }
  return countRef.current;
};
