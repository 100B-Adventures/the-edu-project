import { useEffect, useState } from 'react';

import { useSession } from '@/providers/session/session-context';

import { RESPONSE_LIMIT_MS } from './use-level-reload';

/**
 * 로그인 확인이 끝나기를 기다리는 중인지. 그동안 회원·비회원 어느 쪽으로도 묻지 않는다.
 * 확인이 10초를 넘기면 기다리기를 멈춰 비회원 화면을 열고, 뒤늦게 로그인이 확인되면 회원으로 다시 묻는다.
 */
export const useSessionWait = () => {
  const { status } = useSession();
  const checking = status === 'loading';
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    if (!checking) return;
    const timer = window.setTimeout(() => setTimedOut(true), RESPONSE_LIMIT_MS);
    return () => window.clearTimeout(timer);
  }, [checking]);
  return checking && !timedOut;
};

/** 기다리는 동안의 조회: 끝나지 않아 화면이 불러오는 중에 머문다. */
export const pendingLoad = <T>() => new Promise<T>(() => {});
