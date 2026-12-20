import type { ReactNode } from 'react';

import { SessionProviderContext } from '@/providers/session/session-context';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useLevelTestFlow } from './use-level-test-flow';

const mocks = vi.hoisted(() => ({
  startLevel: vi.fn(),
  claimLevel: vi.fn(),
  levelProblems: vi.fn(),
  levelResult: vi.fn(),
  memberLevelResult: vi.fn(),
}));

vi.mock('../api/slice3.repository', () => ({ slice3Repository: mocks }));

const input = {
  privacyConsent: true,
  aiConsent: false,
  schoolLevel: '고2',
  currentGrade: '3등급',
  goal: '2등급',
  worry: '계산 실수',
  recentGrade: '3',
};

const wrapper = (status: 'authenticated' | 'unauthenticated') => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SessionProviderContext.Provider value={{ status, member: null } as never}>
      {children}
    </SessionProviderContext.Provider>
  );
  return Wrapper;
};

describe('레벨 시작 뒤 로그인 승계(api-contract S09)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mocks.startLevel.mockResolvedValue({ testId: 7, status: 'IN_PROGRESS' });
    mocks.levelProblems.mockResolvedValue({ problems: [], remainingSeconds: 1500 });
    mocks.claimLevel.mockResolvedValue(undefined);
  });

  it('T-SHL-C40 로그인한 학생이 레벨을 시작하면 승계 호출을 한 번 한다', async () => {
    const { result } = renderHook(() => useLevelTestFlow(), {
      wrapper: wrapper('authenticated'),
    });
    await act(async () => {
      await result.current.start(input);
    });
    expect(mocks.claimLevel).toHaveBeenCalledTimes(1);
  });

  it('T-SHL-C41 비로그인이면 승계를 부르지 않는다', async () => {
    const { result } = renderHook(() => useLevelTestFlow(), {
      wrapper: wrapper('unauthenticated'),
    });
    await act(async () => {
      await result.current.start(input);
    });
    expect(mocks.claimLevel).not.toHaveBeenCalled();
  });

  it('T-SHL-C42 승계가 실패해도 레벨 흐름은 계속된다', async () => {
    mocks.claimLevel.mockRejectedValue(new Error('409'));
    const { result } = renderHook(() => useLevelTestFlow(), {
      wrapper: wrapper('authenticated'),
    });
    await act(async () => {
      await result.current.start(input);
    });
    expect(mocks.levelProblems).toHaveBeenCalled();
  });
});
