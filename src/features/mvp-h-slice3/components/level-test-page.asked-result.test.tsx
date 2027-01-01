import type { ReactNode } from 'react';

import { SessionProviderContext } from '@/providers/session/session-context';
import { renderWithQuery } from '@/tests/features/mvp-h-slice1/helpers';
import { screen, waitFor } from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LevelTestPage } from './level-test-page';

const mocks = vi.hoisted(() => ({
  levelProblems: vi.fn(),
  levelResult: vi.fn(),
  memberLevelResult: vi.fn(),
  programOrNull: vi.fn(),
  publicCatalog: vi.fn(),
  myLevelTests: vi.fn(),
}));

vi.mock('../api/slice3.repository', () => ({ slice3Repository: mocks }));
vi.mock('../api/backend-extras', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/backend-extras')>()),
  backendExtras: { myLevelTests: mocks.myLevelTests },
}));
vi.mock('../hooks/use-sales-offers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/use-sales-offers')>()),
  useSalesOffers: () => ({
    data: { program: null, ebook: null },
    loading: false,
    error: false,
    reload: vi.fn(),
  }),
}));

const Student = ({ children }: { children: ReactNode }) => (
  <SessionProviderContext.Provider
    value={{ status: 'authenticated', member: null } as never}
  >
    {children}
  </SessionProviderContext.Provider>
);

describe('B1 만료된 비회원 테스트가 남은 기기에서 /level?result=번호', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.history.replaceState(null, '', '/level?result=9');
    window.localStorage.setItem('odokgong.level.guest-test-id', '9');
    window.localStorage.setItem(
      'odokgong.level.resume-v1',
      JSON.stringify({ testId: 9, drafts: {} })
    );
    mocks.programOrNull.mockResolvedValue(null);
    mocks.myLevelTests.mockResolvedValue([]);
    mocks.levelProblems.mockRejectedValue(
      new AxiosError('failed', 'ERR', undefined, undefined, {
        status: 404,
        data: { code: 'LEVEL_TEST_NOT_FOUND' },
      } as AxiosResponse)
    );
    mocks.memberLevelResult.mockResolvedValue({
      testId: 9,
      resultCode: 'REVIEWING',
      summary: '선생님이 답안을 확인하고 있어요.',
      status: 'WAITING_TEACHER',
      benefitKind: 'NONE',
      disclaimer: '참고 자료예요.',
      report: null,
    });
  });

  it('회원 결과가 이기고, 만료 화면이 뜨지 않으며 저장본을 지우지 않는다', async () => {
    renderWithQuery(
      <Student>
        <LevelTestPage />
      </Student>
    );
    await waitFor(() =>
      expect(mocks.memberLevelResult).toHaveBeenCalledWith(9)
    );
    expect(
      (await screen.findAllByText(/선생님이 답안을 확인하고 있어요/))[0]
    ).toBeVisible();
    expect(screen.queryByText('이전 테스트를 이어갈 수 없어요')).toBeNull();
    expect(mocks.levelProblems).not.toHaveBeenCalled();
    expect(
      window.localStorage.getItem('odokgong.level.resume-v1')
    ).not.toBeNull();
    // 한 번 열었으므로 홈의 결과 줄은 더 뜨지 않는다.
    expect(
      window.localStorage.getItem('odokgong.level.guest-test-id')
    ).toBeNull();
  });
});
