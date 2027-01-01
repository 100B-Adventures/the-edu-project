import {
  apiFailure,
  networkFailure,
} from '@/features/alimtalk-consent/test-utils';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SocialSelectRole } from './social-select-role';

let query = '';
const mocks = vi.hoisted(() => ({
  put: vi.fn(),
  push: vi.fn(),
  memberInfo: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ refresh: vi.fn() }),
}));
vi.mock('@/shared/api', () => ({
  api: {
    private: { put: mocks.put },
    public: {},
    bff: { client: { get: mocks.memberInfo } },
  },
  withSessionRefresh: (request: () => unknown) => request(),
}));
vi.mock('@/features/invite/hooks', () => ({
  useAcceptInvitation: () => ({ acceptInvitation: vi.fn() }),
}));

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SocialSelectRole />
    </QueryClientProvider>
  );

const button = (name: string) => screen.getByRole('button', { name });
const phone = () => screen.getByLabelText(/휴대폰 번호/);
const agree = () =>
  screen.getByRole('checkbox', { name: /학습 알림을 카카오톡으로 받기/ });
const role = (name: string) =>
  fireEvent.click(screen.getByRole('radio', { name }));
const fillName = () =>
  fireEvent.change(screen.getByLabelText('이름'), {
    target: { value: '한서연' },
  });
const fillPhone = (value = '01000000000') =>
  fireEvent.change(phone(), { target: { value } });
const sentBody = async () => {
  await waitFor(() => expect(mocks.put).toHaveBeenCalledTimes(1));
  const [path, body, options] = mocks.put.mock.calls[0]!;
  expect(path).toBe('/member/members/profile');
  expect(options).toEqual({ ownNotice: true });
  return body;
};

beforeEach(() => {
  query = '';
  mocks.put.mockReset().mockResolvedValue({ data: null });
  mocks.push.mockReset();
  mocks.memberInfo.mockReset();
});

describe('카카오 첫 가입 역할 기본값(D-192)', () => {
  it.each([[''], ['token=abc']])(
    '주소가 "%s" 이면 학생이 골라져 있다',
    (value) => {
      query = value;
      show();

      expect(screen.getByRole('radio', { name: '학생' })).toBeChecked();
      expect(screen.getByRole('radio', { name: '선생님' })).not.toBeChecked();
    }
  );
});

describe('가입 끝내기 번호·동의 칸(pub.signup)', () => {
  it('C27 동의는 꺼진 채 시작하고 쓰는 곳 글이 유형을 따른다', () => {
    show();
    expect(agree()).toHaveAttribute('aria-checked', 'false');
    expect(
      screen.getByText('선생님 핀, 질문 답, 과제, 수업노트')
    ).toBeVisible();
    expect(screen.getByText(/알림은 아직 준비 중이에요/)).toBeVisible();
    expect(phone()).toHaveAttribute('data-clarity-mask', 'true');
    expect(phone()).not.toHaveAttribute('name');
    role('선생님');
    expect(screen.getByText('학생 질문, 과제 제출, 상담')).toBeVisible();
  });

  it.each([
    ['ROLE_STUDENT', '학생'],
    ['ROLE_TEACHER', '선생님'],
  ])(
    'C14 %s 는 숫자만 담은 번호와 화면의 안내 버전을 보낸다',
    async (value, label) => {
      show();
      role(label);
      fillName();
      fillPhone();
      expect(phone()).toHaveValue('010-0000-0000');
      fireEvent.click(agree());
      fireEvent.click(button('가입 끝내기'));

      expect(await sentBody()).toEqual({
        role: value,
        name: '한서연',
        alimtalk: {
          consented: true,
          phoneNumber: '01000000000',
          noticeVersion: '2027-01-v1',
        },
      });
      await waitFor(() => expect(mocks.push).toHaveBeenCalled());
      expect(screen.queryByText(/이미 있는 번호|이미 쓰/)).toBeNull();
    }
  );

  it.each([
    ['', false, /알림을 받으려면 번호가 필요해요/],
    ['', true, /알림을 받으려면 번호가 필요해요/],
    ['0212345', true, /번호가 맞지 않아요/],
    ['01000000000', false, /번호를 남기려면 여기에 동의해 주세요/],
  ])(
    'C14 번호 "%s", 동의 %s 이면 보내지 않고 안내한다',
    async (value, on, message) => {
      show();
      fillName();
      if (value) fillPhone(value);
      if (on) fireEvent.click(agree());
      fireEvent.click(button('가입 끝내기'));

      expect(await screen.findByText(message)).toBeVisible();
      expect(mocks.put).not.toHaveBeenCalled();
    }
  );

  it('C14 "지금은 안 받을래요"는 번호를 적었어도 alimtalk 없이 가입한다', async () => {
    show();
    fillName();
    fillPhone();
    fireEvent.click(button('지금은 안 받을래요'));

    expect(await sentBody()).toEqual({ role: 'ROLE_STUDENT', name: '한서연' });
  });

  it('이름이 비면 "지금은 안 받을래요"도 안내하고 보내지 않는다', async () => {
    show();
    fireEvent.click(button('지금은 안 받을래요'));
    expect(await screen.findByText('이름을 넣어 주세요')).toBeVisible();
    expect(mocks.put).not.toHaveBeenCalled();
  });

  it('C28 학부모로 바꾸면 칸이 사라지고, 적던 번호는 보내지도 남지도 않는다', async () => {
    show();
    fillPhone();
    fireEvent.click(agree());
    role('학부모');
    expect(screen.queryByTestId('consent-fields')).toBeNull();
    expect(
      screen.queryByRole('button', { name: '지금은 안 받을래요' })
    ).toBeNull();

    role('학생');
    expect(phone()).toHaveValue('');
    expect(agree()).toHaveAttribute('aria-checked', 'false');

    fillPhone();
    role('학부모');
    fillName();
    fireEvent.click(button('가입 끝내기'));
    expect(await sentBody()).toEqual({ role: 'ROLE_PARENT', name: '한서연' });
  });

  it('C32 안내가 바뀌면(409) 동의를 끄고 다시 읽게 한다. 넣은 번호는 남는다', async () => {
    mocks.put.mockRejectedValue(apiFailure(409, 'ALIMTALK_NOTICE_OUTDATED'));
    show();
    fillName();
    fillPhone();
    fireEvent.click(agree());
    fireEvent.click(button('가입 끝내기'));

    expect(
      await screen.findByText('안내가 바뀌었어요. 다시 읽고 켜 주세요')
    ).toBeVisible();
    expect(agree()).toHaveAttribute('aria-checked', 'false');
    expect(phone()).toHaveValue('010-0000-0000');
    expect(button('새 안내 불러오기')).toBeVisible();
  });

  it.each([
    ['서버 멈춤', apiFailure(503), /지금은 할 수 없어요/],
    ['네트워크 끊김', networkFailure(), /지금은 할 수 없어요/],
    ['그 밖의 거절', apiFailure(400, 'INVALID_ROLE'), /가입을 끝내지 못했어요/],
  ])(
    '%s 이면 화면에 남아 안내하고 넣은 내용을 지킨다',
    async (_, error, message) => {
      mocks.put.mockRejectedValue(error);
      show();
      fillName();
      fillPhone();
      fireEvent.click(agree());
      fireEvent.click(button('가입 끝내기'));

      expect(await screen.findByText(message)).toBeVisible();
      expect(phone()).toHaveValue('010-0000-0000');
      expect(mocks.push).not.toHaveBeenCalled();
    }
  );

  it('보내는 동안 "가입하는 중"이고 두 버튼이 잠긴다', async () => {
    mocks.put.mockReturnValue(new Promise(() => {}));
    show();
    fillName();
    fireEvent.click(button('지금은 안 받을래요'));

    expect(
      await screen.findByRole('button', { name: /가입하는 중/ })
    ).toBeDisabled();
    expect(button('지금은 안 받을래요')).toBeDisabled();
  });

  it.each([
    ['ROLE_STUDENT', '', '/dashboard'],
    ['ROLE_TEACHER', 'redirect=/level', '/level'],
  ])(
    '403 인데 가입이 끝나 있으면(%s) 원래 가려던 곳으로 보낸다',
    async (memberRole, search, target) => {
      query = search;
      mocks.put.mockRejectedValue(apiFailure(403));
      mocks.memberInfo.mockResolvedValue({ data: { role: memberRole } });
      show();
      fillName();
      fireEvent.click(button('지금은 안 받을래요'));

      await waitFor(() => expect(mocks.push).toHaveBeenCalledWith(target));
      expect(mocks.memberInfo).toHaveBeenCalledWith('/api/v1/member/info');
      expect(screen.queryByText(/가입을 끝내지 못했어요/)).toBeNull();
    }
  );

  it('403 이고 가입이 안 끝났으면 화면에 남아 안내한다', async () => {
    mocks.put.mockRejectedValue(apiFailure(403));
    mocks.memberInfo.mockResolvedValue({ data: { role: 'ROLE_MEMBER' } });
    show();
    fillName();
    fireEvent.click(button('지금은 안 받을래요'));

    expect(await screen.findByText(/가입을 끝내지 못했어요/)).toBeVisible();
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
