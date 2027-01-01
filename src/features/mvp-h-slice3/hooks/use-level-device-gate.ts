'use client';

import { useContext, useEffect, useState } from 'react';

import { SessionProviderContext } from '@/providers/session/session-context';

import { adoptLevelDevice } from '../api/adopt-level-device';
import { discardLevelDevice, hasLevelDeviceData } from '../model/level-device';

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
  const role = session?.member?.role;
  // 회원 번호 없이 로그인만 알려진 경우(시험 등)는 비회원 저장본을 건드리지 않고 연다.
  const signedInUnknown =
    viewer === undefined && session?.status === 'authenticated';
  const [opened, setOpened] = useState<number | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [foreign, setForeign] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (viewer === undefined) return;
    let active = true;
    setFailed(false);
    setForeign(false);
    // 비회원 화면은 바로 연다. 저장본 정리는 이어 풀기가 읽기 직전에 한다.
    if (viewer === null) {
      setOpened(undefined);
      return;
    }
    void adoptLevelDevice(viewer, role)
      .then((adopted) => {
        if (!active) return;
        if (adopted === 'ready') setOpened(viewer);
        else if (adopted === 'foreign') setForeign(true);
        else setFailed(true);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [viewer, role, attempt]);

  const ready =
    viewer === null ||
    signedInUnknown ||
    (viewer !== undefined && opened === viewer);
  const sessionError = session?.status === 'error';
  return {
    viewer: viewer ?? null,
    state: ready
      ? ('ready' as const)
      : foreign
        ? ('foreign' as const)
        : failed || sessionError
          ? ('failed' as const)
          : ('checking' as const),
    // 확인에 실패했을 때만 읽는다(브라우저에서만 생기는 상태).
    saved: (failed || sessionError) && hasLevelDeviceData(),
    // 선생님은 레벨 테스트를 볼 수 없다(LevelGuestShell 의 막힘 화면과 같은 규칙).
    startNew:
      role === 'ROLE_TEACHER'
        ? undefined
        : () => {
            discardLevelDevice();
            setAttempt((current) => current + 1);
          },
    retry: () => {
      if (sessionError) void session?.refresh();
      else setAttempt((current) => current + 1);
    },
  };
};
