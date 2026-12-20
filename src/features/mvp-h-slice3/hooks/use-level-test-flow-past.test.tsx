import type { ReactNode } from 'react';

import { SessionProviderContext } from '@/providers/session/session-context';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useLevelTestFlow } from './use-level-test-flow';

const mocks = vi.hoisted(() => ({
  levelResult: vi.fn(),
  memberLevelResult: vi.fn(),
}));

vi.mock('../api/slice3.repository', () => ({ slice3Repository: mocks }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <SessionProviderContext.Provider
    value={{ status: 'authenticated', member: null } as never}
  >
    {children}
  </SessionProviderContext.Provider>
);

describe('지난 레벨 테스트 결과 열기 (손님 토큰 없는 다른 브라우저)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('T-PAST-1 openPastResult 는 회원 주소(memberLevelResult)를 부르고 손님 주소는 부르지 않는다', async () => {
    mocks.memberLevelResult.mockResolvedValue({ testId: 126, status: 'DONE' });
    const { result } = renderHook(() => useLevelTestFlow(), { wrapper });

    await act(async () => {
      await result.current.openPastResult(126);
    });

    expect(mocks.memberLevelResult).toHaveBeenCalledWith(126);
    expect(mocks.levelResult).not.toHaveBeenCalled();
    expect(result.current.result).toMatchObject({ testId: 126 });
    expect(result.current.error).toBe('');
  });

  it('T-PAST-2 못 읽으면 실패 문구를 error 로 남긴다', async () => {
    mocks.memberLevelResult.mockRejectedValue(new Error('404'));
    const { result } = renderHook(() => useLevelTestFlow(), { wrapper });

    await act(async () => {
      await result.current.openPastResult(126);
    });

    expect(result.current.error).toContain('지난 결과를 불러오지 못했어요');
  });
});
