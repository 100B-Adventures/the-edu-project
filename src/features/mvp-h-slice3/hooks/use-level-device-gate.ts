'use client';

import { useContext, useEffect, useState } from 'react';

import { SessionProviderContext } from '@/providers/session/session-context';

import { adoptLevelDevice } from '../api/adopt-level-device';

/** 회원 번호, 비회원은 null, 아직 모르면 undefined(읽지도 지우지도 않는다). */
const useViewer = (): number | null | undefined => {
  const session = useContext(SessionProviderContext);
  if (!session || session.status === 'unauthenticated') return null;
  if (session.status !== 'authenticated') return undefined;
  return session.member?.id;
};

export const useLevelDeviceGate = () => {
  const session = useContext(SessionProviderContext);
  const viewer = useViewer();
  // 회원 번호 없이 로그인만 알려진 경우(시험 등)는 비회원 저장본을 건드리지 않고 연다.
  const signedInUnknown =
    viewer === undefined && session?.status === 'authenticated';
  const [opened, setOpened] = useState<number | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (viewer === undefined) return;
    let active = true;
    setFailed(false);
    // 비회원 화면은 바로 연다. 저장본 정리는 이어 풀기가 읽기 직전에 한다.
    if (viewer === null) {
      setOpened(undefined);
      return;
    }
    void adoptLevelDevice(viewer).then((ok) => {
      if (!active) return;
      if (ok) setOpened(viewer);
      else setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [viewer, attempt]);

  const ready =
    viewer === null ||
    signedInUnknown ||
    (viewer !== undefined && opened === viewer);
  const sessionError = session?.status === 'error';
  return {
    viewer: viewer ?? null,
    state: ready
      ? ('ready' as const)
      : failed || sessionError
        ? ('failed' as const)
        : ('checking' as const),
    retry: () => {
      if (sessionError) void session?.refresh();
      else setAttempt((current) => current + 1);
    },
  };
};
