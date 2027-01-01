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
    expect(
      await screen.findByText(
        '12문제 중 8문제 맞음 · 지수함수부터 다시 보면 좋아요'
      )
    ).toBeVisible();
    expect(mocks.post).toHaveBeenCalledWith(
      '/common/level-tests/guest-token-1/claim',
      undefined,
      expect.anything()
    );
    expect(screen.getByRole('link', { name: '결과 보기' })).toHaveAttribute(
      'href',
      '/level'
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

  it('비회원으로 본 테스트가 없으면 아무것도 부르지 않고 토큰도 만들지 않는다', async () => {
    renderWithQuery(<GuestLevelResultLine />);
    await Promise.resolve();
    expect(mocks.post).not.toHaveBeenCalled();
    expect(mocks.get).not.toHaveBeenCalled();
    expect(
      window.localStorage.getItem('odokgong.level.guest-token')
    ).toBeNull();
  });

  it('선생님은 이어받지 않는다', () => {
    guestTest();
    mocks.member = { id: 2, role: 'ROLE_TEACHER' };
    renderWithQuery(<GuestLevelResultLine />);
    expect(mocks.post).not.toHaveBeenCalled();
  });
});
