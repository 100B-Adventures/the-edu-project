import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useLevelEntry } from './use-level-entry';

const state = vi.hoisted(() => ({
  status: 'authenticated',
  role: null as string | null,
  track: undefined as string | undefined,
  failed: false,
  refresh: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({
    status: state.status,
    member: state.role ? { role: state.role } : null,
    refresh: state.refresh,
  }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({
    data: state.track ? { track: state.track } : undefined,
    isError: state.failed,
    refetch: state.refetch,
  }),
}));

describe('레벨 테스트로 보낼 수 있는 사람', () => {
  it.each([
    ['세션 로딩', 'loading', null, undefined, false, 'unknown'],
    ['세션 조회 실패', 'error', null, undefined, false, 'session-error'],
    ['선생님', 'authenticated', 'ROLE_TEACHER', undefined, false, 'teacher'],
    ['학부모', 'authenticated', 'ROLE_PARENT', undefined, false, 'level'],
    ['비로그인', 'unauthenticated', null, undefined, false, 'level'],
    ['1:1 학생', 'authenticated', 'ROLE_STUDENT', 'ONE', false, 'one'],
    [
      '구분 조회 실패',
      'authenticated',
      'ROLE_STUDENT',
      undefined,
      true,
      'error',
    ],
  ])('T-LEVEL-ENTRY %s', (_name, status, role, track, failed, expected) => {
    Object.assign(state, { status, role, track, failed });
    expect(renderHook(() => useLevelEntry()).result.current.state).toBe(
      expected
    );
  });

  it('T-LEVEL-ENTRY-RETRY 세션 조회가 실패했으면 다시 시도가 세션을 다시 읽는다', () => {
    Object.assign(state, {
      status: 'error',
      role: null,
      track: undefined,
      failed: false,
    });
    renderHook(() => useLevelEntry()).result.current.retry();
    expect(state.refresh).toHaveBeenCalled();
    expect(state.refetch).not.toHaveBeenCalled();
  });
});
