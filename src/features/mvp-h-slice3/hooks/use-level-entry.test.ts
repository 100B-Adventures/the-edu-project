import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useLevelEntry } from './use-level-entry';

const state = vi.hoisted(() => ({
  status: 'authenticated',
  role: null as string | null,
  track: undefined as string | undefined,
  failed: false,
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({
    status: state.status,
    member: state.role ? { role: state.role } : null,
  }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({
    data: state.track ? { track: state.track } : undefined,
    isError: state.failed,
    refetch: vi.fn(),
  }),
}));

describe('레벨 테스트로 보낼 수 있는 사람', () => {
  it.each([
    ['세션 로딩', 'loading', null, undefined, false, 'unknown'],
    ['세션 조회 실패', 'error', null, undefined, false, 'unknown'],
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
});
