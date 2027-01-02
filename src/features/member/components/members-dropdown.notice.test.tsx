import { http } from '@/shared/api/http/http.transport';
import { installHttpInterceptors } from '@/shared/api/http/interceptors';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import MembersDropdown from './members-dropdown';

/** 공통 알림과 화면 알림을 한 곳에 모아 몇 개 떴는지 센다. */
const notice = vi.hoisted(() => vi.fn());
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: notice,
}));
vi.mock('@/shared/lib', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ShowErrorToast: notice,
}));

const answer = vi.hoisted(() => ({ status: 0 }));
const adapter = async (config: InternalAxiosRequestConfig) => {
  const response = answer.status
    ? { status: answer.status, data: {}, headers: {}, config, statusText: '' }
    : undefined;
  throw new AxiosError('실패', 'ERR', config, {}, response);
};

let eject: () => void;
const original = http.private.defaults.adapter;
beforeAll(() => {
  eject = installHttpInterceptors();
  http.private.defaults.adapter = adapter;
});
afterAll(() => {
  eject();
  http.private.defaults.adapter = original;
});
beforeEach(() => notice.mockClear());

const press = async (label: string) => {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MembersDropdown
        studyRoomId={7}
        memberId="11"
        isTerminated={label === '수업 다시 시작하기'}
      />
    </QueryClientProvider>
  );
  await user.click(screen.getByAltText('더보기'));
  await user.click(screen.getByText(label));
  if (label === '학생 내보내기')
    await user.click(screen.getByRole('button', { name: '삭제' }));
};

describe('서버 장애·연결 끊김의 알림은 하나', () => {
  it.each([
    ['수업 종료하기', 503],
    ['수업 종료하기', 0],
    ['수업 다시 시작하기', 503],
    ['수업 다시 시작하기', 0],
    ['학생 내보내기', 503],
    ['학생 내보내기', 0],
  ])('%s (상태 %i)', async (label, status) => {
    answer.status = status;

    await press(label);

    await waitFor(() => expect(notice).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(notice).toHaveBeenCalledTimes(1);
    expect(notice.mock.calls[0]?.[0]).toBe(
      status ? 'SERVER_ERROR' : 'NETWORK_ERROR'
    );
  });
});

describe('응답 전에 그 학생 줄이 사라져도', () => {
  it('거절 까닭을 알린다', async () => {
    let finish: () => void = () => {};
    http.private.defaults.adapter = (config) =>
      new Promise((_, reject) => {
        finish = () =>
          reject(
            new AxiosError(
              '거절',
              'ERR',
              config,
              {},
              {
                status: 404,
                data: { code: 'STUDENT_NOT_FOUND_IN_STUDYROOM' },
                headers: {},
                config,
                statusText: '',
              }
            )
          );
      });
    const user = userEvent.setup();
    const view = render(
      <QueryClientProvider client={new QueryClient()}>
        <MembersDropdown
          studyRoomId={7}
          memberId="11"
          isTerminated={false}
        />
      </QueryClientProvider>
    );
    await user.click(screen.getByAltText('더보기'));
    await user.click(screen.getByText('수업 종료하기'));
    await new Promise((resolve) => setTimeout(resolve, 20));

    view.unmount();
    finish();

    await waitFor(() =>
      expect(notice).toHaveBeenCalledWith('이미 내보낸 학생이에요')
    );
  });
});
