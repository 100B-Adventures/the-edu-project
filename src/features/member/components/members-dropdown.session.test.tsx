import { http } from '@/shared/api/http/http.transport';
import { installHttpInterceptors } from '@/shared/api/http/interceptors';
import { SESSION_EXPIRED_MESSAGE } from '@/shared/lib/errors/session-expired';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import MembersDropdown from './members-dropdown';

/** 공통 알림(react-toastify)과 화면 알림을 한 곳에 모아 센다. 공통 알림의 중복 거름은 진짜를 쓴다. */
const notice = vi.hoisted(() => vi.fn());
vi.mock('react-toastify', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  toast: { error: notice },
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: notice,
}));
vi.mock('@/shared/api/http/refresh', () => ({
  ensureRefreshSession: () => Promise.reject(new Error('갱신 거절')),
}));

const answer = vi.hoisted(() => ({ code: '' }));
const adapter = async (config: InternalAxiosRequestConfig) => {
  throw new AxiosError(
    '만료',
    'ERR',
    config,
    {},
    {
      status: 401,
      data: { code: answer.code },
      headers: {},
      config,
      statusText: '',
    }
  );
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
beforeEach(() => {
  notice.mockClear();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  // 공통 알림은 같은 알림을 3초 동안 한 번만 띄운다.
  vi.advanceTimersByTime(3500);
  vi.useRealTimers();
});

describe('로그인이 만료된 채 누르면 알림은 하나', () => {
  it.each(['SESSION_COOKIE_MISSING', 'TOKEN_EXPIRED'])(
    '401 %s',
    async (code) => {
      answer.code = code;
      for (const label of [
        '수업 종료하기',
        '수업 다시 시작하기',
        '학생 내보내기',
      ]) {
        notice.mockClear();
        const user = userEvent.setup({
          advanceTimers: vi.advanceTimersByTime,
        });
        const view = render(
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

        await waitFor(() => expect(notice).toHaveBeenCalled());
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(notice.mock.calls).toEqual([[SESSION_EXPIRED_MESSAGE]]);
        view.unmount();
        vi.advanceTimersByTime(3500);
      }
    }
  );
});
