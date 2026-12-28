import { QueryObserver } from '@tanstack/react-query';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { makeQueryClient } from './query-provider';

const THREE_HOURS = 1000 * 60 * 60 * 3;

const observe = (runningOnServer: boolean) =>
  new QueryObserver(makeQueryClient(runningOnServer), {
    queryKey: ['profile-image'],
    queryFn: async () => null,
    gcTime: THREE_HOURS,
    enabled: false,
  });

describe('시험 항목 NF-MEM 서버 렌더 조회 캐시', () => {
  afterEach(() => vi.restoreAllMocks());

  test('서버에서는 gcTime 타이머를 걸지 않아 요청이 붙잡히지 않는다', () => {
    const timer = vi.spyOn(globalThis, 'setTimeout');

    observe(true);

    expect(timer.mock.calls.filter(([, ms]) => ms === THREE_HOURS)).toEqual([]);
  });

  test('브라우저에서는 훅이 준 gcTime 그대로 건다', () => {
    vi.useFakeTimers();
    const timer = vi.spyOn(globalThis, 'setTimeout');

    observe(false);

    expect(timer.mock.calls.some(([, ms]) => ms === THREE_HOURS)).toBe(true);
    vi.useRealTimers();
  });
});
