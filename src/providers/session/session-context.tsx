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
  /** 서버가 HTML 을 그릴 때의 상태. 하이드레이션 첫 렌더는 이 값을 읽어 서버와 같게 맞춘다. */
  ssrStatus?: SessionStatus;
  refresh: () => Promise<MemberDTO | null>;
}

const SessionContext = createContext<SessionContextValue | undefined>(
  undefined
);

export const SessionProviderContext = SessionContext;

export const useSession = () => {
  const context = useContext(SessionContext);
  if (!context)
    throw new Error(
      'SessionProvider가 존재하지 않는 곳에서 세션을 사용하려고 했습니다.'
    );
  // 하이드레이션 첫 렌더에는 서버 HTML 을 그릴 때의 값(회원 없음)을 돌려준다. 세션 조회가 하이드레이션 도중 끝나면
  // 아직 붙지 않은 조각이 첫 렌더에서 서버와 다른 상태를 읽어 React #418 이 난다. 이 훅은 조각마다 따로 계산되므로
  // 늦게 붙는 조각도 자기 첫 렌더에서는 서버 값을 읽고, 붙은 뒤에 실제 값으로 다시 그린다.
  const hydrated = useHydrated();
  return useMemo(
    () =>
      hydrated || context.ssrStatus === undefined
        ? context
        : {
            ...context,
            status: context.ssrStatus,
            member: null,
            error: null,
            expired: false,
          },
    [hydrated, context]
  );
};
