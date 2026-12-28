import { useRef } from 'react';

import { useSession } from '@/providers/session/session-context';

/**
 * 화면이 떠 있는 채 확인됐던 회원이 없어지거나 다른 계정으로 바뀐 횟수. 화면의 key 로 써서 앞 계정의
 * 획·사진·입력·조회 결과를 모두 버린다. 회원을 처음 알게 되는 것(확인 중 -> 회원·비회원)은 세지 않는다.
 * 회원 값이 잠깐 비어도 비회원으로 확정(`unauthenticated`: 401·403·로그아웃)되기 전에는 세지 않는다.
 * 통신 실패는 react-query 가 앞 회원을 그대로 두고, 없더라도 `error` 라 쓰던 글이 남는다.
 */
export const useMemberSwitchCount = () => {
  const { member, status } = useSession();
  const memberId = member?.id;
  const seenRef = useRef<number | undefined>(undefined);
  const countRef = useRef(0);
  if (memberId != null) {
    if (seenRef.current != null && seenRef.current !== memberId) {
      countRef.current += 1;
    }
    seenRef.current = memberId;
  } else if (status === 'unauthenticated' && seenRef.current != null) {
    countRef.current += 1;
    seenRef.current = undefined;
  }
  return countRef.current;
};
