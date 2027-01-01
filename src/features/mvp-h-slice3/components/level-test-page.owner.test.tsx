import type { ReactNode } from 'react';

import { SessionProviderContext } from '@/providers/session/session-context';
import { renderWithQuery } from '@/tests/features/mvp-h-slice1/helpers';
import { act, renderHook, screen, waitFor } from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useLevelTestFlow } from '../hooks/use-level-test-flow';
import {
  discardOwnedLevelDevice,
  enforceLevelOwner,
  readLevelOwner,
} from '../model/level-device';
import { LevelTestPage } from './level-test-page';

const mocks = vi.hoisted(() => ({
  levelProblems: vi.fn(),
  levelResult: vi.fn(),
  memberLevelResult: vi.fn(),
  claimStoredLevel: vi.fn(),
  claimLevel: vi.fn(),
  startLevel: vi.fn(),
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

const TOKEN = 'odokgong.level.guest-token';
const RESUME = 'odokgong.level.resume-v1';
const A = 1;
const B = 2;

/** 앞 사람이 이 기기에 남긴 것. owner: 회원 번호, null=비회원, undefined=주인 칸 없는 옛 저장본. */
const leftOn = (owner: number | null | undefined) => {
  window.localStorage.setItem(TOKEN, 'token-before');
  if (owner !== undefined) {
    window.localStorage.setItem(
      'odokgong.level.owner',
      JSON.stringify({ token: 'token-before', memberId: owner })
    );
  }
  window.localStorage.setItem(
    RESUME,
    JSON.stringify({ testId: 7, drafts: {} })
  );
};

type Who = {
  status: string;
  member: { id: number } | null;
  refresh?: () => void;
};
const guest: Who = { status: 'unauthenticated', member: null };
const member = (id: number): Who => ({
  status: 'authenticated',
  member: { id },
});

const Session = ({ who, children }: { who: Who; children: ReactNode }) => (
  <SessionProviderContext.Provider value={who as never}>
    {children}
  </SessionProviderContext.Provider>
);
const page = (who: Who) => (
  <Session who={who}>
    <LevelTestPage />
  </Session>
);
const open = (who: Who) => renderWithQuery(page(who));

const httpError = (status: number) =>
  new AxiosError('failed', 'ERR', undefined, undefined, {
    status,
    data: {},
  } as AxiosResponse);

const SUMMARY = '앞 사람의 결과예요';
const submitted = {
  testId: 7,
  currentStep: 5,
  status: 'SUBMITTED',
  problems: [1, 2, 3].map((n) => ({
    problemSetId: n,
    problemRef: `LEVEL-${n}`,
    prompt: `문제 ${n}`,
    imageUrl: null,
    choices: ['1', '2'],
    point: 10,
    submittedAnswer: '1',
    handwritingMediaId: null,
  })),
};
const result = {
  testId: 7,
  resultCode: 'REVIEWING',
  summary: SUMMARY,
  status: 'WAITING_TEACHER',
  benefitKind: 'NONE',
  disclaimer: '참고 자료예요.',
  report: null,
};
const intro = () => screen.findByText(/지금 내 위치부터|오독공이 받는 학생/);
const seen = () => screen.findAllByText(new RegExp(SUMMARY));

describe('B2 이 기기의 레벨 테스트는 주인만 본다', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/level');
    mocks.programOrNull.mockResolvedValue(null);
    mocks.myLevelTests.mockResolvedValue([]);
    mocks.claimStoredLevel.mockResolvedValue(undefined);
    mocks.claimLevel.mockResolvedValue(undefined);
    mocks.levelProblems.mockResolvedValue(submitted);
    mocks.levelResult.mockResolvedValue(result);
  });

  it.each([
    ['다른 회원', member(B)],
    ['비회원', guest],
  ])(
    'A 가 로그인해 제출한 뒤 %s 이 /level 을 열면 결과를 읽지 않고 둘 다 버린다',
    async (_, who) => {
      leftOn(A);
      open(who);
      await intro();
      expect(mocks.levelProblems).not.toHaveBeenCalled();
      expect(screen.queryByText(new RegExp(SUMMARY))).toBeNull();
      expect(window.localStorage.getItem(TOKEN)).toBeNull();
      expect(window.localStorage.getItem(RESUME)).toBeNull();
    }
  );

  it('A 가 풀던 중 로그아웃하면 다음 사람에게 답이 보이지 않는다', async () => {
    leftOn(A);
    mocks.levelProblems.mockResolvedValue({
      ...submitted,
      status: 'IN_PROGRESS',
    });
    discardOwnedLevelDevice();
    expect(window.localStorage.getItem(RESUME)).toBeNull();
    open(guest);
    await intro();
    expect(mocks.levelProblems).not.toHaveBeenCalled();
  });

  it('로그아웃은 아직 이어받지 않은 비회원 테스트를 남긴다', () => {
    leftOn(null);
    discardOwnedLevelDevice();
    expect(window.localStorage.getItem(TOKEN)).toBe('token-before');
    expect(window.localStorage.getItem(RESUME)).not.toBeNull();
  });

  it('B 가 새로 시작하면 A 의 토큰이 아닌 새 토큰에 B 를 주인으로 적는다', async () => {
    leftOn(A);
    mocks.startLevel.mockImplementation(() => new Promise(() => undefined));
    const { result: flow } = renderHook(() => useLevelTestFlow(), {
      wrapper: ({ children }) => <Session who={member(B)}>{children}</Session>,
    });
    enforceLevelOwner(B);
    act(() => {
      void flow.current.start({
        privacyConsent: true,
        aiConsent: false,
        schoolLevel: '고2',
        currentGrade: '3',
        goal: '2',
        worry: '계산',
      });
    });
    const token = window.localStorage.getItem(TOKEN);
    expect(token).not.toBeNull();
    expect(token).not.toBe('token-before');
    expect(readLevelOwner()).toBe(B);
  });

  it('세션이 만료돼 회원이 바뀌면 열려 있던 앞 회원의 화면도 버린다', async () => {
    leftOn(A);
    const view = open(member(A));
    await seen();
    view.rerender(page(guest));
    await intro();
    expect(screen.queryByText(new RegExp(SUMMARY))).toBeNull();
    expect(window.localStorage.getItem(TOKEN)).toBeNull();
  });

  it.each(['loading', 'error'])(
    '세션이 %s 인 동안에는 읽어 그리지도 지우지도 않는다',
    (status) => {
      leftOn(A);
      open({ status, member: null, refresh: vi.fn() });
      expect(mocks.levelProblems).not.toHaveBeenCalled();
      expect(mocks.claimStoredLevel).not.toHaveBeenCalled();
      expect(window.localStorage.getItem(TOKEN)).toBe('token-before');
      expect(window.localStorage.getItem(RESUME)).not.toBeNull();
    }
  );

  it.each(['loading', 'error'])(
    'M3·M4 %s 에서 회원으로 바뀌면 /level?result 는 이어 풀기 없이 결과를 연다',
    async (status) => {
      window.history.replaceState(null, '', '/level?result=9');
      leftOn(A);
      mocks.levelProblems.mockRejectedValue(httpError(404));
      mocks.memberLevelResult.mockResolvedValue({ ...result, testId: 9 });
      const view = open({ status, member: null, refresh: vi.fn() });
      view.rerender(page(member(A)));
      await seen();
      expect(mocks.levelProblems).not.toHaveBeenCalled();
      expect(screen.queryByText('이전 테스트를 이어갈 수 없어요')).toBeNull();
    }
  );

  it('M4 비회원은 결과 번호가 있어도 자기 저장본을 이어 본다', async () => {
    window.history.replaceState(null, '', '/level?result=9');
    leftOn(null);
    open(guest);
    await seen();
    expect(mocks.memberLevelResult).not.toHaveBeenCalled();
    expect(mocks.levelResult).toHaveBeenCalledWith(7);
  });

  it('M4 남의 결과 번호(404)는 결과를 보이지 않고 저장본을 남긴다', async () => {
    window.history.replaceState(null, '', '/level?result=999');
    leftOn(A);
    mocks.memberLevelResult.mockRejectedValue(httpError(404));
    open(member(A));
    await waitFor(() =>
      expect(mocks.memberLevelResult).toHaveBeenCalledWith(999)
    );
    await intro();
    expect(screen.queryByText(new RegExp(SUMMARY))).toBeNull();
    expect(window.localStorage.getItem(RESUME)).not.toBeNull();
  });

  it('비회원이 제출한 뒤 가입하면 이어받아 결과를 잃지 않고, 로그아웃하면 지운다', async () => {
    leftOn(null);
    open(member(A));
    await seen();
    expect(mocks.claimStoredLevel).toHaveBeenCalledWith('token-before');
    expect(readLevelOwner()).toBe(A);
    discardOwnedLevelDevice();
    expect(window.localStorage.getItem(TOKEN)).toBeNull();
  });

  it('비회원이 풀던 중 로그인하면 답을 이어 푼다', async () => {
    leftOn(null);
    mocks.levelProblems.mockResolvedValue({
      ...submitted,
      status: 'IN_PROGRESS',
    });
    open(member(A));
    expect((await screen.findAllByText('문제 1'))[0]).toBeVisible();
    expect(window.localStorage.getItem(TOKEN)).toBe('token-before');
    expect(readLevelOwner()).toBe(A);
  });

  it('남이 이어받은 비회원 토큰(409)은 버리고 쓰지 않는다', async () => {
    leftOn(null);
    mocks.claimStoredLevel.mockRejectedValue(httpError(409));
    open(member(B));
    await intro();
    expect(mocks.levelProblems).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(TOKEN)).toBeNull();
  });

  it('주인 칸 없는 옛 저장본: 비회원에게는 버린다', async () => {
    leftOn(undefined);
    open(guest);
    await intro();
    expect(mocks.levelProblems).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(TOKEN)).toBeNull();
  });

  it('주인 칸 없는 옛 저장본: 회원은 서버가 확인해 준 뒤에 본다', async () => {
    leftOn(undefined);
    mocks.claimStoredLevel.mockRejectedValueOnce(httpError(503));
    open(member(A));
    const retry = await screen.findByRole('button', { name: '다시 불러오기' });
    expect(mocks.levelProblems).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(TOKEN)).toBe('token-before');
    act(() => retry.click());
    await seen();
    expect(readLevelOwner()).toBe(A);
  });
});
