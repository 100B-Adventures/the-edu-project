'use client';

import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { useCurrentMember } from '@/providers/session/hooks/use-current-member';

import {
  SessionContextValue,
  SessionProviderContext,
  SessionStatus,
} from './session-context';

interface SessionProviderProps {
  children: ReactNode;
  initialHasSession: boolean;
}

type ResolveSessionStatusParams = {
  initialHasSession: boolean;
  hydrated: boolean;
  isPending: boolean;
  isError: boolean;
  hasMember: boolean;
};

export const resolveSessionStatus = ({
  initialHasSession,
  hydrated,
  isPending,
  isError,
  hasMember,
}: ResolveSessionStatusParams): SessionStatus => {
  if (initialHasSession && !hydrated) return 'loading';
  if (!initialHasSession && !hasMember) return 'unauthenticated';
  if (isPending) return 'loading';
  // 회원 정보가 남아 있으면 다시 묻기가 한 번 실패해도 화면을 둔다(쓰던 글·시험 답 보존).
  if (hasMember) return 'authenticated';
  if (isError) return 'error';
  return 'unauthenticated';
};

export const SessionProvider = ({
  children,
  initialHasSession,
}: SessionProviderProps) => {
  const [hydrated, setHydrated] = useState(false);
  const {
    data: member,
    isPending,
    isError,
    refetch,
  } = useCurrentMember(initialHasSession);

  useEffect(() => setHydrated(true), []);

  // 쿼리상태 변환
  const status: SessionStatus = useMemo(
    () =>
      resolveSessionStatus({
        initialHasSession,
        hydrated,
        isPending,
        isError,
        hasMember: Boolean(member),
      }),
    [initialHasSession, hydrated, isPending, isError, member]
  );

  // Context Value
  const value: SessionContextValue = useMemo(
    () => ({
      status: status,
      ssrStatus: resolveSessionStatus({
        initialHasSession,
        hydrated: false,
        isPending: true,
        isError: false,
        hasMember: false,
      }),
      member: member || null,
      error: isError ? 'SESSION_ERROR' : null,
      expired: initialHasSession && status === 'unauthenticated',
      refresh: async () => {
        const result = await refetch();
        return result.data || null;
      },
    }),
    [status, member, isError, refetch, initialHasSession]
  );

  return (
    <SessionProviderContext.Provider value={value}>
      {children}
    </SessionProviderContext.Provider>
  );
};
