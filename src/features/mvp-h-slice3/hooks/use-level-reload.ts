'use client';

import { useState } from 'react';

import { memberKeys } from '@/entities/member';
import { shellKeys } from '@/entities/shell';
import { withTimeout } from '@/shared/lib/with-timeout';
import { useQueryClient } from '@tanstack/react-query';

import { type LevelEntryState, useLevelEntry } from './use-level-entry';

export const RESPONSE_LIMIT_MS = 10_000;

/**
 * 세션·학생 구분 다시 읽기. 다시 읽는 동안과 그 답이 아직 안 온 동안에는 조회 상태가 처음 읽을 때('unknown')로
 * 돌아가므로, 누르던 실패 상태를 그대로 둔다. 10초가 넘으면 버튼만 다시 누를 수 있게 푼다.
 */
export const useLevelReload = () => {
  const { state, retry } = useLevelEntry();
  const client = useQueryClient();
  const [held, setHeld] = useState<LevelEntryState | null>(null);
  const [waiting, setWaiting] = useState(false);
  const frozen = waiting || state === 'unknown' ? held : null;
  if (held !== null && frozen === null) setHeld(null);
  const level = frozen ?? state;

  const retryLevel = async () => {
    // 답 없는 앞 요청이 남아 있으면 react-query 는 새로 묻지 않고 그것을 기다린다. 끊고 묻는다.
    if (state === 'unknown') {
      await Promise.all(
        [memberKeys.info(), shellKeys.track()].map((queryKey) =>
          client.cancelQueries({ queryKey })
        )
      );
    }
    await retry();
  };
  /** also: 같은 버튼으로 함께 다시 읽는 조회. */
  const reload = async (also: Promise<unknown> | null = null) => {
    const failed = level === 'error' || level === 'session-error';
    setHeld(level);
    setWaiting(true);
    try {
      await withTimeout(
        Promise.all([also, failed ? retryLevel() : null]),
        RESPONSE_LIMIT_MS,
        '다시 읽기 시간 초과'
      );
    } catch {
      // 시간이 넘어도 실패 화면은 그대로이고 버튼만 다시 누를 수 있게 푼다.
    } finally {
      setWaiting(false);
    }
  };
  return { level, waiting, reload };
};
