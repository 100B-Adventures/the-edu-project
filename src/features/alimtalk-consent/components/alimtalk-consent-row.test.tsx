import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { apiFailure, networkFailure } from '../test-utils';
import { AlimtalkConsentRow } from './alimtalk-consent-row';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  toast: vi.fn(),
}));
vi.mock('@/shared/api', () => ({
  api: { private: { get: mocks.get, put: mocks.put } },
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: mocks.toast,
}));

const OFF = {
  consented: false,
  phoneNumber: null,
  consentedAt: null,
  noticeVersion: null,
  sendingAvailable: false,
};
const ON = {
  consented: true,
  phoneNumber: '01000000000',
  consentedAt: '2027-01-01T20:13:00',
  noticeVersion: '2027-01-v1',
  sendingAvailable: false,
};

let client: QueryClient;
const show = (role: 'ROLE_STUDENT' | 'ROLE_TEACHER' = 'ROLE_STUDENT') => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AlimtalkConsentRow role={role} />
    </QueryClientProvider>
  );
};
const click = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }));
const phone = () => screen.getByLabelText(/휴대폰 번호/);
const agree = () => screen.getByRole('checkbox');
const fill = (value = '01000000000') =>
  fireEvent.change(phone(), { target: { value } });

beforeEach(() => {
  mocks.get.mockReset().mockResolvedValue({ data: OFF });
  mocks.put.mockReset().mockResolvedValue({ data: ON });
  mocks.toast.mockReset();
});

describe('마이페이지 카카오톡 알림 줄(me, t.my)', () => {
  it('D3 제목과 설명 글 크기는 마이페이지 다른 줄과 같다(16·14)', async () => {
    show();
    expect(screen.getByText('카카오톡 알림')).toHaveClass('text-base');
    expect(
      (await screen.findByText('받지 않아요')).closest('small')
    ).toHaveClass('text-sm');
  });

  it('불러오는 동안에는 "받지 않아요"를 먼저 보이지 않는다', () => {
    mocks.get.mockReturnValue(new Promise(() => {}));
    show();
    expect(screen.getByText('불러오는 중이에요')).toBeVisible();
    expect(screen.queryByText('받지 않아요')).toBeNull();
  });

  it('불러오지 못하면 다시 불러올 수 있다', async () => {
    mocks.get.mockRejectedValueOnce(apiFailure(500));
    show();
    await click('다시 불러오기');
    expect(await screen.findByText('받지 않아요')).toBeVisible();
    expect(mocks.get).toHaveBeenCalledWith('/common/alimtalk-consent');
  });

  it.each([
    ['ROLE_STUDENT', '선생님 핀, 질문 답, 과제, 수업노트'],
    ['ROLE_TEACHER', '학생 질문, 과제 제출, 상담'],
  ] as const)(
    'C27 %s 의 쓰는 곳 글, 동의는 꺼진 채 시작한다',
    async (role, usage) => {
      show(role);
      await click('번호 넣기');
      expect(screen.getByText(usage)).toBeVisible();
      expect(agree()).toHaveAttribute('aria-checked', 'false');
      expect(phone()).toHaveFocus();
    }
  );

  it('C29 둘 다 있어야 저장하고, 저장한 번호는 가운데를 가린다', async () => {
    show();
    await click('번호 넣기');
    await click('저장하기');
    expect(screen.getByText(/알림을 받으려면 번호가 필요해요/)).toBeVisible();
    fill();
    await click('저장하기');
    expect(
      screen.getByText('번호를 남기려면 여기에 동의해 주세요')
    ).toBeVisible();
    fireEvent.click(agree());
    fill('021');
    await click('저장하기');
    expect(screen.getByText(/번호가 맞지 않아요/)).toBeVisible();
    expect(mocks.put).not.toHaveBeenCalled();

    fill();
    await click('저장하기');
    const masked = await screen.findByText('010-****-0000');
    expect(masked).toHaveAttribute('data-clarity-mask', 'true');
    expect(screen.getByText('알림은 아직 준비 중이에요')).toBeVisible();
    expect(mocks.put).toHaveBeenCalledWith(
      '/common/alimtalk-consent',
      {
        consented: true,
        phoneNumber: '01000000000',
        noticeVersion: '2027-01-v1',
      },
      { ownNotice: true }
    );
    expect(mocks.toast).toHaveBeenCalledWith('번호를 저장했어요');
    expect(screen.getByRole('button', { name: '번호 바꾸기' })).toHaveFocus();
  });

  it('C29 번호 바꾸기는 저장한 번호를 채워 열고 새 번호를 보낸다', async () => {
    mocks.get.mockResolvedValue({ data: ON });
    mocks.put.mockResolvedValue({
      data: { ...ON, phoneNumber: '01000001111' },
    });
    show();
    await click('번호 바꾸기');
    expect(phone()).toHaveValue('010-0000-0000');
    expect(agree()).toHaveAttribute('aria-checked', 'true');
    fill('01000001111');
    await click('저장하기');
    expect(await screen.findByText('010-****-1111')).toBeVisible();
  });

  it('C30 끄기 전에 번호를 지운다고 알리고, 끄면 번호 null 을 보낸다', async () => {
    mocks.get.mockResolvedValue({ data: ON });
    mocks.put.mockResolvedValue({ data: OFF });
    show();
    expect(
      await screen.findByText('끄면 알림용으로 받은 번호를 지워요')
    ).toBeVisible();
    fireEvent.click(screen.getByRole('switch', { name: '카카오톡 알림 받기' }));

    expect(await screen.findByText('받지 않아요')).toBeVisible();
    expect(mocks.put.mock.calls[0]![1]).toEqual({
      consented: false,
      phoneNumber: null,
      noticeVersion: '2027-01-v1',
    });
    expect(mocks.toast).toHaveBeenCalledWith(
      '카카오톡 알림을 끄고 알림용 번호를 지웠어요'
    );
    await click('번호 넣기');
    expect(phone()).toHaveValue('');
  });

  it('끄기에 실패하면 켜진 채로 두고 안내한다', async () => {
    mocks.get.mockResolvedValue({ data: ON });
    mocks.put.mockRejectedValue(apiFailure(429));
    show();
    fireEvent.click(await screen.findByRole('switch'));
    expect(await screen.findByText('잠시 뒤에 다시 해 주세요')).toBeVisible();
    expect(screen.getByRole('switch')).toBeChecked();
  });

  it('C32 옛 안내에 한 동의는 켜진 채로 열지 않는다', async () => {
    mocks.get.mockResolvedValue({
      data: { ...ON, noticeVersion: '2026-12-v0' },
    });
    show();
    await click('번호 바꾸기');
    expect(agree()).toHaveAttribute('aria-checked', 'false');
  });

  it('C32 안내가 바뀌면(409) 동의를 끄고 넣은 번호는 남긴다', async () => {
    mocks.put.mockRejectedValue(apiFailure(409, 'ALIMTALK_NOTICE_OUTDATED'));
    show();
    await click('번호 넣기');
    fill();
    fireEvent.click(agree());
    await click('저장하기');
    expect(
      await screen.findByText('안내가 바뀌었어요. 다시 읽고 켜 주세요')
    ).toBeVisible();
    expect(agree()).toHaveAttribute('aria-checked', 'false');
    expect(phone()).toHaveValue('010-0000-0000');
  });

  it.each([
    [
      apiFailure(429, 'ALIMTALK_CONSENT_RATE_LIMITED'),
      '잠시 뒤에 다시 해 주세요',
    ],
    [apiFailure(503), '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요'],
    [
      networkFailure(),
      '저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요',
    ],
  ])('저장 실패 %#: 안내하고 넣은 번호를 남긴다', async (error, message) => {
    mocks.put.mockRejectedValue(error);
    show();
    await click('번호 넣기');
    fill();
    fireEvent.click(agree());
    await click('저장하기');
    expect(await screen.findByText(message)).toBeVisible();
    expect(phone()).toHaveValue('010-0000-0000');
  });

  it('로그인 만료(401)는 로그인이 끝났다고 알린다', async () => {
    const { AuthError } = await import('@/shared/lib/error');
    const { SESSION_EXPIRED, SESSION_EXPIRED_MESSAGE } = await import(
      '@/shared/lib/errors/session-expired'
    );
    mocks.put.mockRejectedValue(new AuthError(SESSION_EXPIRED));
    show();
    await click('번호 넣기');
    fill();
    fireEvent.click(agree());
    await click('저장하기');
    expect(await screen.findByText(SESSION_EXPIRED_MESSAGE)).toBeVisible();
  });

  it('저장하는 동안 버튼이 잠긴다', async () => {
    mocks.put.mockReturnValue(new Promise(() => {}));
    show();
    await click('번호 넣기');
    fill();
    fireEvent.click(agree());
    await click('저장하기');
    expect(
      await screen.findByRole('button', { name: /저장하는 중/ })
    ).toBeDisabled();
    await waitFor(() => expect(mocks.put).toHaveBeenCalledTimes(1));
  });

  it('발송이 켜져 있으면 입력 칸의 "준비 중" 글이 없다', async () => {
    mocks.get.mockResolvedValue({ data: { ...OFF, sendingAvailable: true } });
    show();
    await click('번호 넣기');
    expect(screen.queryByText(/아직 준비 중/)).toBeNull();
  });

  it('"준비 중" 글은 번호·동의 테두리 안 맨 아래에 있다', async () => {
    show();
    await click('번호 넣기');
    expect(
      screen.getByTestId('consent-fields').lastElementChild
    ).toHaveTextContent(
      '알림은 아직 준비 중이에요. 지금은 번호와 동의만 받아요.'
    );
  });

  it('끄는 중에는 "바꾸기"를 누를 수 없다', async () => {
    mocks.get.mockResolvedValue({ data: ON });
    mocks.put.mockReturnValue(new Promise(() => {}));
    show();
    fireEvent.click(await screen.findByRole('switch'));
    expect(await screen.findByText('끄는 중이에요')).toBeVisible();
    expect(screen.getByRole('button', { name: '번호 바꾸기' })).toBeDisabled();
  });

  it.each([
    ['끄기', OFF, '받지 않아요'],
    ['저장', { ...ON, phoneNumber: '01000001111' }, '010-****-1111'],
  ])('늦게 온 조회가 %s 결과를 덮지 않는다', async (kind, result, shown) => {
    mocks.get.mockResolvedValueOnce({ data: ON });
    let late!: (value: unknown) => void;
    mocks.get.mockReturnValue(new Promise((resolve) => (late = resolve)));
    mocks.put.mockResolvedValue({ data: result });
    show();
    await screen.findByRole('switch');
    void client.refetchQueries();
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2));
    if (kind === '끄기') fireEvent.click(screen.getByRole('switch'));
    else {
      await click('번호 바꾸기');
      fill('01000001111');
      await click('저장하기');
    }
    expect(await screen.findByText(shown)).toBeVisible();
    late({ data: ON });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByText(shown)).toBeVisible();
  });

  it('같은 오류로 다시 눌러도 그 칸으로 초점이 가고, 동의 칸은 오류와 이어진다', async () => {
    show();
    await click('번호 넣기');
    fill();
    await click('저장하기');
    expect(agree()).toHaveFocus();
    expect(agree()).toHaveAttribute('aria-invalid', 'true');
    expect(agree()).toHaveAccessibleDescription(
      '번호를 남기려면 여기에 동의해 주세요'
    );
    screen.getByRole('button', { name: '닫기' }).focus();
    await click('저장하기');
    expect(agree()).toHaveFocus();
  });

  it.each([
    ['+82 10-0000-0000', '010-0000-0000'],
    ['+82 010 0000 0000', '010-0000-0000'],
  ])('붙여 넣은 %s 는 %s 로 읽는다', async (typed, shown) => {
    show();
    await click('번호 넣기');
    fill(typed);
    expect(phone()).toHaveValue(shown);
  });

  it('11자리를 넘으면 자르지 않고 형식 오류로 보인다', async () => {
    show();
    await click('번호 넣기');
    fill('010000000001');
    expect(phone()).toHaveValue('010000000001');
    expect(screen.getByText(/번호가 맞지 않아요/)).toBeVisible();
    fireEvent.click(agree());
    await click('저장하기');
    expect(mocks.put).not.toHaveBeenCalled();
  });
});
