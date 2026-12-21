import { useMemberStore } from '@/store';

/**
 * 칼럼 API 를 고를 때 쓰는 역할. 본래 역할이 선생님이어도 서버가 관리자 권한을 더 준 회원(isAdmin)은
 * 관리자 경로(/admin/column-articles)로 나가야 남의 글도 지우고 고칠 수 있다.
 */
export const useEffectiveColumnRole = () => {
  const member = useMemberStore((state) => state.member);
  if (member?.role === 'ROLE_ADMIN' || member?.isAdmin === true) {
    return 'ROLE_ADMIN' as const;
  }
  return member?.role;
};
