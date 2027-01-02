import type { ReactNode } from 'react';

import { SessionProviderContext } from '@/providers/session/session-context';
import { renderWithQuery } from '@/tests/features/mvp-h-slice1/helpers';
import {
  act,
  fireEvent,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as adopt from '../api/adopt-level-device';
import { useLevelTestFlow } from '../hooks/use-level-test-flow';
import {
  discardLevelDevice,
  discardOwnedLevelDevice,
  markFreshStart,
  queueUnclaimed,
} from '../model/level-device';
import { LevelTestPage } from './level-test-page';

const mocks = vi.hoisted(() => ({
  levelProblems: vi.fn(),
  levelResult: vi.fn(),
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
const OWNER = 'odokgong.level.owner';
const UNCLAIMED = 'odokgong.level.unclaimed';
const STUDENT = 1;

type Who = {
  status: string;
  member: { id: number; role: string } | null;
};
const guest: Who = { status: 'unauthenticated', member: null };
const as = (id: number, role = 'ROLE_STUDENT'): Who => ({
  status: 'authenticated',
  member: { id, role },
});
const Session = ({ who, children }: { who: Who; children: ReactNode }) => (
  <SessionProviderContext.Provider value={who as never}>
    {children}
  </SessionProviderContext.Provider>
);
const open = (who: Who) =>
  renderWithQuery(
    <Session who={who}>
      <LevelTestPage />
    </Session>
  );
const flowAs = (who: Who) =>
  renderHook(() => useLevelTestFlow(), {
    wrapper: ({ children }) => <Session who={who}>{children}</Session>,
  }).result;

const left = (memberId: number | null) => {
  window.localStorage.setItem(TOKEN, 'token-before');
  window.localStorage.setItem(
    OWNER,
    JSON.stringify({ token: 'token-before', memberId })
  );
  window.localStorage.setItem(
    RESUME,
    JSON.stringify({ testId: 7, drafts: {} })
  );
};
const httpError = (status: number) =>
  new AxiosError('failed', 'ERR', undefined, undefined, {
    status,
    data: {},
  } as AxiosResponse);
const unclaimed = () => window.localStorage.getItem(UNCLAIMED) ?? '[]';
const owner = () => window.localStorage.getItem(OWNER);

const SUMMARY = '학생의 결과예요';
const problems = (status: string) => ({
  testId: 7,
  currentStep: 5,
  status,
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
});
const input = {
  privacyConsent: true,
  aiConsent: false,
  schoolLevel: '고2',
  currentGrade: '3',
  goal: '2',
  worry: '계산',
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, '', '/level');
  mocks.programOrNull.mockResolvedValue(null);
  mocks.myLevelTests.mockResolvedValue([]);
  mocks.claimStoredLevel.mockResolvedValue(undefined);
  mocks.claimLevel.mockResolvedValue(undefined);
  mocks.levelProblems.mockResolvedValue(problems('SUBMITTED'));
  mocks.levelResult.mockResolvedValue({
    testId: 7,
    resultCode: 'REVIEWING',
    summary: SUMMARY,
    status: 'WAITING_TEACHER',
    benefitKind: 'NONE',
    disclaimer: '참고 자료예요.',
    report: null,
  });
});

describe('K1 학생이 아닌 계정', () => {
  it('K1 403 이면 주인을 적지 않고 결과를 보이지 않으며, 학생이 로그인하면 이어진다', async () => {
    left(null);
    mocks.claimStoredLevel.mockRejectedValueOnce(httpError(403));
    const teacher = open(as(9, 'ROLE_TEACHER'));
    expect(
      await screen.findByText('이 기기에 남은 레벨 테스트가 있어요')
    ).toBeVisible();
    // 선생님은 레벨 테스트를 볼 수 없으니 새로 시작하는 단추가 없다.
    expect(screen.queryByRole('button', { name: '새로 시작하기' })).toBeNull();
    expect(mocks.levelProblems).not.toHaveBeenCalled();
    expect(owner()).toContain('"memberId":null');
    teacher.unmount();
    discardOwnedLevelDevice();
    expect(window.localStorage.getItem(TOKEN)).toBe('token-before');

    open(as(STUDENT));
    expect(
      (await screen.findAllByText(new RegExp(SUMMARY))).length
    ).toBeGreaterThan(0);
  });

  it('K6 학생의 403(서버에 없는 테스트)은 주인을 적지 않는다', async () => {
    left(null);
    mocks.claimStoredLevel.mockRejectedValue(httpError(403));
    open(as(STUDENT));
    await waitFor(() => expect(mocks.levelProblems).toHaveBeenCalled());
    expect(owner()).toContain('"memberId":null');
    expect(unclaimed()).toBe('[]');
  });
});

describe('N1 볼 수 있는 계정이 남은 기록에 막힘', () => {
  it('N1 확인을 받은 뒤에만 지우고 새로 시작한다', async () => {
    left(null);
    open(as(9, 'ROLE_PARENT'));
    fireEvent.click(
      await screen.findByRole('button', { name: '새로 시작하기' })
    );
    expect(
      screen.getByText('남은 레벨 테스트 기록이 사라집니다.')
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '취소' }));
    expect(window.localStorage.getItem(TOKEN)).toBe('token-before');
    fireEvent.click(screen.getByRole('button', { name: '새로 시작하기' }));
    fireEvent.click(screen.getByTestId('level-foreign-confirm'));
    expect(window.localStorage.getItem(TOKEN)).toBeNull();
    expect(
      (await screen.findAllByText(/오독공이 받는 학생/)).length
    ).toBeGreaterThan(0);
    expect(mocks.levelProblems).not.toHaveBeenCalled();
  });
});

describe('N3 새로 고침 뒤의 새 시작', () => {
  it('N3 만료 화면에서 누른 표시가 남아 옛 결과가 열리지 않고, 시작하면 지운다', async () => {
    left(null);
    mocks.startLevel
      .mockResolvedValueOnce({ testId: 7, status: 'SUBMITTED' })
      .mockResolvedValue({ testId: 8, status: 'IN_PROGRESS' });
    mocks.levelProblems.mockResolvedValue(problems('IN_PROGRESS'));
    const before = renderHook(() => useLevelTestFlow(), {
      wrapper: ({ children }) => <Session who={guest}>{children}</Session>,
    });
    await waitFor(() =>
      expect(before.result.current.loadingResume).toBe(false)
    );
    act(() => before.result.current.restart({ unlessSubmitted: true }));
    before.unmount();

    const flow = flowAs(guest);
    await waitFor(() => expect(flow.current.loadingResume).toBe(false));
    await act(() => flow.current.start(input));
    expect(mocks.startLevel).toHaveBeenCalledTimes(2);
    expect(window.localStorage.getItem(TOKEN)).not.toBe('token-before');
    expect(
      window.localStorage.getItem('odokgong.level.fresh-start')
    ).toBeNull();
  });
});

describe('K2 만료 화면에서 새로 시작', () => {
  const session = (status: string) => ({
    testId: 7,
    currentStep: 5,
    status,
  });

  it('K2 서버가 제출한 테스트를 돌려주면 새 토큰으로 다시 시작한다', async () => {
    left(null);
    mocks.startLevel
      .mockResolvedValueOnce(session('SUBMITTED'))
      .mockResolvedValueOnce(session('IN_PROGRESS'));
    mocks.levelProblems.mockResolvedValue(problems('IN_PROGRESS'));
    const flow = flowAs(guest);
    await waitFor(() => expect(flow.current.loadingResume).toBe(false));
    act(() => flow.current.restart({ unlessSubmitted: true }));
    await act(() => flow.current.start(input));
    expect(mocks.startLevel).toHaveBeenCalledTimes(2);
    expect(window.localStorage.getItem(TOKEN)).not.toBe('token-before');
    expect(mocks.levelResult).not.toHaveBeenCalled();
    expect(flow.current.result).toBeNull();
  });

  it('K2 제출 전 테스트면 토큰을 그대로 둔다', async () => {
    left(null);
    mocks.startLevel.mockResolvedValue(session('IN_PROGRESS'));
    mocks.levelProblems.mockResolvedValue(problems('IN_PROGRESS'));
    const flow = flowAs(guest);
    await waitFor(() => expect(flow.current.loadingResume).toBe(false));
    act(() => flow.current.restart({ unlessSubmitted: true }));
    await act(() => flow.current.start(input));
    expect(mocks.startLevel).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(TOKEN)).toBe('token-before');
  });
});

describe('K3 아직 안 이어진 테스트', () => {
  it.each([
    ['통신 오류', new AxiosError('Network Error')],
    ['503', httpError(503)],
  ])(
    'K3 비회원 것의 이어받기가 %s 면 로그아웃 뒤에도 남아 다시 잇는다',
    async (_, failure) => {
      left(null);
      mocks.claimStoredLevel.mockRejectedValueOnce(failure);
      const first = open(as(STUDENT));
      await waitFor(() => expect(mocks.levelProblems).toHaveBeenCalled());
      first.unmount();
      discardOwnedLevelDevice();
      expect(window.localStorage.getItem(TOKEN)).toBeNull();
      expect(unclaimed()).toContain('token-before');

      open(as(STUDENT));
      await waitFor(() => expect(unclaimed()).toBe('[]'));
      expect(mocks.claimStoredLevel).toHaveBeenLastCalledWith('token-before');
    }
  );

  it('K3 로그인한 채 시작한 테스트는 "다시 받기" 뒤에도 다시 잇는다', async () => {
    mocks.startLevel.mockResolvedValue({
      testId: 7,
      currentStep: 5,
      status: 'IN_PROGRESS',
    });
    mocks.levelProblems.mockResolvedValue(problems('IN_PROGRESS'));
    mocks.claimLevel.mockRejectedValue(new AxiosError('Network Error'));
    const flow = flowAs(as(STUDENT));
    await waitFor(() => expect(flow.current.loadingResume).toBe(false));
    await act(() => flow.current.start(input));
    const token = window.localStorage.getItem(TOKEN)!;
    act(() => flow.current.restart({ newToken: true }));
    expect(unclaimed()).toContain(token);

    open(as(STUDENT));
    await waitFor(() =>
      expect(mocks.claimStoredLevel).toHaveBeenCalledWith(token)
    );
    await waitFor(() => expect(unclaimed()).toBe('[]'));
  });

  it('K3 다른 회원은 남의 못 이은 토큰을 잇지 않는다', async () => {
    window.localStorage.setItem(
      UNCLAIMED,
      JSON.stringify([{ token: 'token-of-1', memberId: STUDENT }])
    );
    open(as(2));
    await screen.findByText(/오독공이 받는 학생/, undefined, {
      timeout: 3000,
    });
    expect(mocks.claimStoredLevel).not.toHaveBeenCalled();
    expect(unclaimed()).toContain('token-of-1');
  });
});

describe('K4 확인 실패 화면', () => {
  it('K4 홈으로 가는 길이 있고, 저장본이 없으면 저장 이야기를 하지 않는다', () => {
    open({ status: 'error', member: null });
    expect(screen.getByRole('link', { name: '처음 화면으로' })).toHaveAttribute(
      'href',
      '/'
    );
    expect(screen.queryByText(/저장한 내용은 지우지 않았어요/)).toBeNull();
  });
});

describe('K5 풀던 중 다시 받기', () => {
  it('K5 답이 사라진다는 확인을 받고, 계속 작성이면 그대로 둔다', async () => {
    left(STUDENT);
    mocks.programOrNull.mockResolvedValue({
      enrollmentId: 1,
      courseTitle: '58일 프로그램',
      status: 'ACTIVE',
      currentDay: 22,
      totalDays: 58,
      bufferCoupons: 0,
      coupons: [],
    });
    mocks.levelProblems.mockResolvedValue(problems('IN_PROGRESS'));
    open(as(STUDENT));
    await screen.findAllByText('문제 1');
    fireEvent.click(
      screen.getByTestId('level-step-intro').querySelector('button')!
    );
    fireEvent.click(await screen.findByRole('button', { name: '다시 받기' }));
    expect(screen.getByText('작성 중인 내용이 사라집니다.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '계속 작성' }));
    expect(window.localStorage.getItem(TOKEN)).toBe('token-before');
    fireEvent.click(screen.getByRole('button', { name: '다시 받기' }));
    window.sessionStorage.setItem('odok-level-photo-resume', '{"testId":7}');
    fireEvent.click(screen.getByTestId('level-retake-confirm'));
    expect(window.localStorage.getItem(TOKEN)).toBeNull();
    expect(window.sessionStorage.getItem('odok-level-photo-resume')).toBeNull();
  });
});

describe('이 기기의 저장본 정리', () => {
  it('못 이은 것은 함께 보내고, 답이 없어도 정한 시간 뒤에는 화면을 연다', async () => {
    vi.useFakeTimers();
    queueUnclaimed(STUDENT, 'slow-1');
    queueUnclaimed(STUDENT, 'slow-2');
    mocks.claimStoredLevel.mockReturnValue(new Promise(() => {}));
    let adopted: string | undefined;
    void adopt
      .adoptLevelDevice(STUDENT, 'ROLE_STUDENT')
      .then((value) => (adopted = value));

    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.claimStoredLevel).toHaveBeenCalledTimes(2);
    expect(adopted).toBeUndefined();
    await vi.advanceTimersByTimeAsync(adopt.UNCLAIMED_WAIT_MS);
    expect(adopted).toBe('ready');
    vi.useRealTimers();
  });

  it('저장본을 버리면 새로 시작 표시도 지운다', () => {
    left(null);
    markFreshStart();
    discardLevelDevice();
    expect(
      window.localStorage.getItem('odokgong.level.fresh-start')
    ).toBeNull();
  });

  it('보호자 계정에는 로그아웃하면 이어 볼 수 있다고 알린다', async () => {
    left(null);
    open(as(2, 'ROLE_PARENT'));
    expect(
      await screen.findByText(
        '로그아웃하거나 학생 계정으로 로그인하면 이어서 볼 수 있어요.'
      )
    ).toBeVisible();
  });

  it('주인 모를 옛 저장본에는 로그아웃하라고 하지 않는다(로그아웃하면 지워진다)', async () => {
    left(null);
    window.localStorage.removeItem(OWNER);
    open(as(2, 'ROLE_PARENT'));

    expect(
      await screen.findByText('학생 계정으로 로그인하면 이어서 볼 수 있어요.')
    ).toBeVisible();
    expect(screen.queryByText(/로그아웃하거나/)).toBeNull();
  });

  it('만료 화면의 새 레벨 테스트 시작은 새로 시작 표시를 남긴다', async () => {
    left(null);
    mocks.levelProblems.mockRejectedValue(httpError(404));
    open(guest);
    fireEvent.click(
      await screen.findByRole('button', { name: '새 레벨 테스트 시작' })
    );
    expect(window.localStorage.getItem('odokgong.level.fresh-start')).toBe('1');
    expect(window.localStorage.getItem(TOKEN)).toBe('token-before');
  });

  it('N7 저장본 확인이 예외로 끝나면 확인 실패 화면을 보인다', async () => {
    left(null);
    const broken = vi
      .spyOn(adopt, 'adoptLevelDevice')
      .mockRejectedValueOnce(new Error('storage'));
    open(as(STUDENT));
    expect(
      await screen.findByRole('button', { name: '다시 불러오기' })
    ).toBeVisible();
    broken.mockRestore();
  });
});
