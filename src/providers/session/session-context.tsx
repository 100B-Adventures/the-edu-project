'use client';

import { createContext, useContext, useMemo } from 'react';

import { MemberDTO } from '@/entities/member';
import { useHydrated } from '@/shared/hooks/use-hydrated';

export type SessionStatus =
  | 'loading'
  | 'authenticated'
  | 'unauthenticated'
  | 'error';

export interface SessionSnapshot {
  status: SessionStatus;
  member: MemberDTO | null;
  error: unknown;
  /** 로그인 쿠키는 있었는데 세션 조회가 401·403 으로 비어 돌아온 경우(D10-03). */
  expired?: boolean;
}

export interface SessionContextValue extends SessionSnapshot {
  /** 서버가 HTML 을 그릴 때의 상태. 하이드레이션 첫 렌더는 이 값과 같아야 한다. */
  ssrStatus?: SessionStatus;
  refresh: () => Promise<MemberDTO | null>;
}

const SessionContext = createContext<SessionContextValue | undefined>(
  undefined
);

export const SessionProviderContext = SessionContext;

export const useSession = () => {
  const context = useContext(SessionContext);
  const hydrated = useHydrated();
  // 하이드레이션 첫 렌더는 서버와 같은 값(회원 없음)을 돌려주고 바로 다음 렌더에서 실제 값을 준다(#418 방지).
  const guarded = useMemo(
    () =>
      context && !hydrated && context.ssrStatus
        ? {
            ...context,
            status: context.ssrStatus,
            member: null,
            error: null,
            expired: false,
          }
        : context,
    [context, hydrated]
  );
  if (!guarded)
    throw new Error(
      'SessionProvider가 존재하지 않는 곳에서 세션을 사용하려고 했습니다.'
    );
  return guarded;
};
