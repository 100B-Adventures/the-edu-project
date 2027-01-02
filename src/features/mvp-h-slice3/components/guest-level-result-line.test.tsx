import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../../../tests/features/mvp-h-slice1/helpers';
import { GuestLevelResultLine } from './guest-level-result-line';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  member: { id: 1, role: 'ROLE_STUDENT' },
}));
vi.mock('@/shared/api', () => ({
  api: { private: { get: mocks.get, post: mocks.post }, public: {} },
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: mocks.member }),
  SessionProviderContext: {},
}));

const guestTest = () => {
  window.localStorage.setItem('odokgong.level.guest-token', 'guest-token-1');
  window.localStorage.setItem('odokgong.level.guest-test-id', '9');
  window.localStorage.setItem(
    'odokgong.level.resume-v1',
    JSON.stringify({ testId: 9, drafts: {} })
  );
};
const rows = (id: number) =>
  mocks.get.mockResolvedValue({
    status: 200,
    message: 'ok',
    data: [
      {
        id,
        takenAt: '2027-01-01T10:00:00',
        ready: true,
        status: 'DONE',
        summary: '지수함수부터 다시 보면 좋아요',
        correctCount: 8,
        totalCount: 12,
      },
    ],
  });

describe('C17 가입 전 레벨 테스트 결과', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mocks.member = { id: 1, role: 'ROLE_STUDENT' };
    mocks.post.mockResolvedValue({});
  });

  it('학생은 저장된 토큰으로 이어받고 결과 줄과 결과 보기를 본다', async () => {
    guestTest();
    rows(9);
    renderWithQuery(<GuestLevelResultLine />);
    // 390 폭에서 "·"만 줄 끝에 남지 않게 점수와 요약은 한 줄씩 둔다.
    expect(await screen.findByText('12문제 중 8문제 맞음')).toBeVisible();
    expect(screen.getByText('지수함수부터 다시 보면 좋아요')).toBeVisible();
    expect(screen.getByTestId('guest-level-result')).not.toHaveTextContent('·');
    expect(mocks.post).toHaveBeenCalledWith(
      '/common/level-tests/guest-token-1/claim',
      undefined,
      expect.anything()
    );
    expect(screen.getByRole('link', { name: '결과 보기' })).toHaveAttribute(
      'href',
      '/level?result=9'
    );
  });

  it('다른 계정이 가져간 기록(409)은 보이지 않고 홈을 막지 않는다', async () => {
    guestTest();
    mocks.post.mockRejectedValue(new Error('409'));
    rows(100);
    const { container } = renderWithQuery(<GuestLevelResultLine />);
    await waitFor(() => expect(mocks.get).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('N2 다른 계정의 것(409)은 버리고 다시 열어도 이어받기를 되풀이하지 않는다', async () => {
    guestTest();
    mocks.post.mockRejectedValue(
      Object.assign(new Error('409'), {
        isAxiosError: true,
        response: { status: 409 },
      })
    );
    rows(100);
    const first = renderWithQuery(<GuestLevelResultLine />);
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    first.unmount();
    renderWithQuery(<GuestLevelResultLine />);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mocks.post).toHaveBeenCalledTimes(1);
  });

  const serverDown = () =>
    mocks.post.mockRejectedValue(
      Object.assign(new Error('503'), {
        isAxiosError: true,
        response: { status: 503 },
      })
    );

  it('N2 주인 모르는 저장본은 이어받기가 5xx 면 주인을 적지 않는다', async () => {
    guestTest();
    serverDown();
    rows(100);
    renderWithQuery(<GuestLevelResultLine />);
    await waitFor(() => expect(mocks.get).toHaveBeenCalled());
    expect(window.localStorage.getItem('odokgong.level.owner')).toBeNull();
    expect(window.localStorage.getItem('odokgong.level.unclaimed')).toBeNull();
  });

  it('N2 비회원 것은 이어받기가 5xx 면 못 이은 것으로 남긴다', async () => {
    guestTest();
    window.localStorage.setItem(
      'odokgong.level.owner',
      JSON.stringify({ token: 'guest-token-1', memberId: null })
    );
    serverDown();
    rows(100);
    renderWithQuery(<GuestLevelResultLine />);
    await waitFor(() => expect(mocks.get).toHaveBeenCalled());
    expect(window.localStorage.getItem('odokgong.level.owner')).toContain(
      '"memberId":1'
    );
    expect(window.localStorage.getItem('odokgong.level.unclaimed')).toContain(
      'guest-token-1'
    );
  });

  it('비회원으로 본 테스트가 없으면 아무것도 부르지 않고 토큰도 만들지 않는다', async () => {
    renderWithQuery(<GuestLevelResultLine />);
    await Promise.resolve();
    expect(mocks.post).not.toHaveBeenCalled();
    expect(mocks.get).not.toHaveBeenCalled();
    expect(
      window.localStorage.getItem('odokgong.level.guest-token')
    ).toBeNull();
  });

  it('B1 이어 풀기 저장본이 만료로 지워진 뒤에도 결과 줄이 남는다', async () => {
    guestTest();
    window.localStorage.removeItem('odokgong.level.resume-v1');
    rows(9);
    renderWithQuery(<GuestLevelResultLine />);
    expect(
      await screen.findByRole('link', { name: '결과 보기' })
    ).toBeVisible();
  });

  it('N2 한 번 이어받으면 다시 부르지 않고, N9 비회원 토큰과 저장본을 버린다', async () => {
    guestTest();
    rows(9);
    const first = renderWithQuery(<GuestLevelResultLine />);
    await screen.findByRole('link', { name: '결과 보기' });
    expect(
      window.localStorage.getItem('odokgong.level.guest-token')
    ).toBeNull();
    expect(window.localStorage.getItem('odokgong.level.resume-v1')).toBeNull();
    first.unmount();
    renderWithQuery(<GuestLevelResultLine />);
    await screen.findByRole('link', { name: '결과 보기' });
    expect(mocks.post).toHaveBeenCalledTimes(1);
  });

  it('N9 아직 풀던 테스트면 이어 풀 토큰을 버리지 않는다', async () => {
    guestTest();
    rows(100);
    renderWithQuery(<GuestLevelResultLine />);
    await waitFor(() => expect(mocks.get).toHaveBeenCalled());
    expect(window.localStorage.getItem('odokgong.level.guest-token')).toBe(
      'guest-token-1'
    );
  });

  it('선생님은 이어받지 않는다', () => {
    guestTest();
    mocks.member = { id: 2, role: 'ROLE_TEACHER' };
    renderWithQuery(<GuestLevelResultLine />);
    expect(mocks.post).not.toHaveBeenCalled();
  });
});
