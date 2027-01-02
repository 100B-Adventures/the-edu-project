import { passwordResetRepository } from '@/entities/password-reset';
import { server } from '@/mocks/node';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AVAILABILITY_WAIT_MS } from '../hooks/use-password-reset-availability';
import { useSecondsLeft } from '../hooks/use-seconds-left';
import { FindPassword } from './find-password';
import { FindPasswordLink } from './find-password-link';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: toast,
}));

const AVAILABILITY = '*/api/v1/public/password-resets/availability';
const SEND = '*/api/v1/public/password-resets';
const CONFIRM = '*/api/v1/public/password-resets/confirm';

// 시험용 값. 실제 계정이 아니다.
const EMAIL = 'someone@example.com';
const CODE = '482913';
const GOOD = 'Aa1!aaaa';

type Sent = { path: string; body: unknown };
let sent: Sent[] = [];

const ok = (data: unknown = null) =>
  HttpResponse.json({ status: 200, message: 'ok', data });
const fail = (status: number, code: string, data?: unknown) =>
  HttpResponse.json({ code, message: '서버 글', data }, { status });

const availability = (enabled: boolean) =>
  server.use(http.get(AVAILABILITY, () => ok({ enabled })));

const post = (url: string, respond: () => Response = () => ok()) =>
  server.use(
    http.post(url, async ({ request }) => {
      sent.push({
        path: new URL(request.url).pathname,
        body: await request.json(),
      });
      return respond();
    })
  );

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));

const openEmailStep = async () => {
  render(<FindPassword />);
  await screen.findByLabelText('이메일');
};
const askCode = (email = EMAIL) => {
  type('이메일', email);
  press('번호 받기');
};
const openCodeStep = async () => {
  await openEmailStep();
  askCode();
  await screen.findByRole('heading', {
    name: '메일로 받은 번호를 넣어 주세요',
  });
};
const submit = (code = CODE, password = GOOD, repeat = password) => {
  type('메일로 받은 번호', code);
  type('새 비밀번호', password);
  type('새 비밀번호 한 번 더', repeat);
  press('비밀번호 바꾸기');
};

beforeEach(() => {
  sent = [];
  toast.mockClear();
  availability(true);
  post(SEND);
  post(CONFIRM);
});
afterEach(() => vi.useRealTimers());

describe('비밀번호 찾기 화면', () => {
  it('C18 이메일 → 번호와 새 비밀번호 → 끝. 계약의 경로와 본문으로 보낸다', async () => {
    await openEmailStep();
    askCode(`  ${EMAIL}  `);
    await screen.findByText(/번호는 10분 동안 쓸 수 있어요/);
    submit(` ${CODE} `);

    await screen.findByRole('heading', { name: '비밀번호를 바꿨어요' });
    expect(sent).toEqual([
      { path: '/api/v1/public/password-resets', body: { email: EMAIL } },
      {
        path: '/api/v1/public/password-resets/confirm',
        body: { email: EMAIL, code: CODE, newPassword: GOOD },
      },
    ]);
  });

  it('C24 끝 화면은 자동 로그인하지 않고 이메일 칸이 열린 로그인으로만 보낸다', async () => {
    await openCodeStep();
    submit();

    const link = await screen.findByRole('link', { name: '로그인하기' });
    expect(link).toHaveAttribute('href', '/login?email=1');
    expect(screen.getByText(/다른 기기에서는 모두 로그아웃/)).toBeVisible();
    expect(sent.map(({ path }) => path)).not.toContain('/api/v1/auth/login');
  });

  it('C19 번호 받기 뒤 글은 넣은 이메일만 다르고 가입 여부를 말하지 않는다', async () => {
    await openCodeStep();

    expect(screen.getByRole('heading').nextElementSibling?.textContent).toBe(
      `${EMAIL} 이메일로 가입했다면 6자리 번호가 가요. 번호는 10분 동안 쓸 수 있어요.`
    );
  });

  it.each([
    [
      400,
      'PASSWORD_RESET_CODE_INVALID',
      '번호가 맞지 않아요. 메일을 다시 확인해 주세요',
    ],
    [
      429,
      'PASSWORD_RESET_CODE_LOCKED',
      '번호를 여러 번 틀렸어요. 번호를 다시 받아 주세요',
    ],
    [
      410,
      'PASSWORD_RESET_CODE_EXPIRED',
      '번호를 쓸 수 있는 시간이 지났어요. 번호를 다시 받아 주세요',
    ],
    [
      429,
      'PASSWORD_RESET_DAY_LIMITED',
      /^오늘은 더 할 수 없어요\. 24시간 뒤에/,
    ],
    [429, 'PASSWORD_RESET_IP_LIMITED', '잠시 뒤에 다시 해 주세요'],
    [
      503,
      'PASSWORD_RESET_UNAVAILABLE',
      '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요',
    ],
    [500, 'INTERNAL', /^비밀번호를 바꾸지 못했어요/],
    [
      400,
      'INVALID_INPUT_VALUE',
      '영문 대문자, 소문자, 숫자, 특수문자를 모두 넣어 주세요',
    ],
  ])('C20·C21·C22 바꾸기 실패 %i %s', async (status, code, text) => {
    post(CONFIRM, () => fail(status, code));
    await openCodeStep();
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(screen.getByLabelText('메일로 받은 번호')).toHaveValue(CODE);
  });

  it.each([
    [
      429,
      'PASSWORD_RESET_SEND_LIMITED',
      { retryAfterSeconds: 60 },
      '1분 뒤에 다시 받을 수 있어요',
    ],
    [
      429,
      'PASSWORD_RESET_SEND_LIMITED',
      { retryAfterSeconds: 61 },
      '번호를 여러 번 받았어요. 10분 뒤에 다시 해 주세요',
    ],
    [429, 'PASSWORD_RESET_IP_LIMITED', undefined, '잠시 뒤에 다시 해 주세요'],
    [429, 'PASSWORD_RESET_DAY_LIMITED', undefined, /^오늘은 더 할 수 없어요/],
    [
      503,
      'PASSWORD_RESET_UNAVAILABLE',
      undefined,
      '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요',
    ],
    [502, 'BACKEND_UNREACHABLE', undefined, /^보내지 못했어요/],
  ])(
    'C22 번호 받기 실패 %i %s %o: 이메일 단계에 남고 적은 이메일이 남는다',
    async (status, code, data, text) => {
      post(SEND, () => fail(status, code, data));
      await openEmailStep();
      askCode();

      expect(await screen.findByRole('alert')).toHaveTextContent(text);
      expect(screen.getByLabelText('이메일')).toHaveValue(EMAIL);
      expect(screen.getByLabelText('이메일')).toHaveAttribute(
        'aria-invalid',
        'true'
      );
    }
  );

  it('C22 본문에 남은 초가 없으면 Retry-After 헤더로 고른다', async () => {
    post(SEND, () =>
      HttpResponse.json(
        { code: 'PASSWORD_RESET_SEND_LIMITED' },
        { status: 429, headers: { 'Retry-After': '300' } }
      )
    );
    await openEmailStep();
    askCode();

    expect(await screen.findByRole('alert')).toHaveTextContent('10분 뒤');
  });

  it('C20 다시 받기는 1분 동안 잠기고 남은 초를 보이며, 풀리면 새로 보내고 적은 번호를 비운다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openCodeStep();
    const locked = screen.getByRole('button', {
      name: /번호 다시 받기 \(\d+초\)/,
    });
    expect(locked).toBeDisabled();
    type('메일로 받은 번호', CODE);

    await act(() => vi.advanceTimersByTimeAsync(61_000));
    press('번호 다시 받기');

    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]?.body).toEqual({ email: EMAIL });
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith('번호를 다시 보냈어요', {
        plain: true,
      })
    );
    expect(screen.getByLabelText('메일로 받은 번호')).toHaveValue('');
    expect(
      screen.getByRole('button', { name: /번호 다시 받기 \(\d+초\)/ })
    ).toBeDisabled();
  });

  it('C22 다시 받기가 1분 상한이면 단추 아래에 알리고 남은 초만큼 잠근다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openCodeStep();
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    post(SEND, () =>
      fail(429, 'PASSWORD_RESET_SEND_LIMITED', { retryAfterSeconds: 42 })
    );
    press('번호 다시 받기');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '1분 뒤에 다시 받을 수 있어요'
    );
    const locked = screen.getByRole('button', {
      name: /번호 다시 받기 \(\d+초\)/,
    });
    expect(locked).toBeDisabled();
    const seconds = Number(locked.textContent?.match(/\d+/)?.[0]);
    expect(seconds).toBeGreaterThan(30);
    expect(seconds).toBeLessThanOrEqual(42);
    expect(locked).toHaveAttribute('aria-describedby', 'find-pw-resend-error');
    expect(toast).not.toHaveBeenCalled();
  });

  it('메일이 안 와요는 도움말을 펴고 접는다', async () => {
    await openCodeStep();
    press('메일이 안 와요');
    expect(screen.getByText(/스팸함을 먼저 봐 주세요/)).toBeVisible();
    press('메일이 안 와요');
    expect(screen.queryByText(/스팸함을 먼저/)).not.toBeInTheDocument();
  });

  it.each([
    ['12345', GOOD, GOOD, /^번호가 맞지 않아요/],
    [CODE, 'Aa1!', 'Aa1!', '8자 이상으로 만들어 주세요'],
    [CODE, 'Aa1! aaaa', 'Aa1! aaaa', '빈칸은 쓸 수 없어요'],
    [CODE, 'aaaaaaaa1!', 'aaaaaaaa1!', /^영문 대문자, 소문자/],
    [CODE, `Aa1!${'a'.repeat(61)}`, `Aa1!${'a'.repeat(61)}`, /너무 길어요/],
    // 4 + 23자 × 3바이트 = 73바이트(27글자)
    [CODE, `Aa1!${'가'.repeat(23)}`, `Aa1!${'가'.repeat(23)}`, /너무 길어요/],
    [CODE, GOOD, `${GOOD}b`, '두 비밀번호가 달라요. 다시 넣어 주세요'],
  ])(
    'C26 보내기 전에 막는다(%s / %s / %s)',
    async (code, password, repeat, text) => {
      await openCodeStep();
      submit(code, password, repeat);

      expect(screen.getByRole('alert')).toHaveTextContent(text);
      expect(sent).toHaveLength(1);
    }
  );

  it('C26 72바이트까지는 보낸다', async () => {
    await openCodeStep();
    submit(CODE, `Aa1!ab${'가'.repeat(22)}`);

    await waitFor(() => expect(sent).toHaveLength(2));
  });

  it('이메일 형식이 틀리면 보내지 않는다', async () => {
    await openEmailStep();
    askCode('someone@');

    expect(screen.getByRole('alert')).toHaveTextContent(
      '이메일이 맞지 않아요. 예: name@example.com'
    );
    expect(sent).toHaveLength(0);
  });

  it('바꾸는 중에 또 눌러도 한 번만 보낸다(A12 는 멱등이 아니다)', async () => {
    await openCodeStep();
    submit();
    fireEvent.submit(screen.getByLabelText('새 비밀번호').closest('form')!);

    await screen.findByRole('heading', { name: '비밀번호를 바꿨어요' });
    expect(sent).toHaveLength(2);
  });

  it('뒤로 가면 이메일은 남고, 번호와 비밀번호는 지워지며 주소·저장소에 남지 않는다', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    await openCodeStep();
    type('메일로 받은 번호', CODE);
    type('새 비밀번호', GOOD);

    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
    });
    expect(screen.getByLabelText('이메일')).toHaveValue(EMAIL);

    act(() => {
      window.dispatchEvent(
        new PopStateEvent('popstate', {
          state: { findPasswordStep: 'code' },
        })
      );
    });
    expect(screen.getByLabelText('메일로 받은 번호')).toHaveValue('');
    expect(screen.getByLabelText('새 비밀번호')).toHaveValue('');
    expect(setItem).not.toHaveBeenCalled();
    expect(window.location.search + window.location.hash).toBe('');
    expect(JSON.stringify(window.history.state)).not.toContain('@');
    setItem.mockRestore();
  });

  it('C25 꺼져 있으면 준비 중 안내와 로그인으로 가는 단추만 보인다', async () => {
    availability(false);
    render(<FindPassword />);

    expect(
      await screen.findByText(/비밀번호 찾기는 아직 준비 중이에요/)
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: '로그인으로 가기' })
    ).toHaveAttribute('href', '/login');
    expect(screen.queryByLabelText('이메일')).not.toBeInTheDocument();
  });

  it('C25 켜짐 확인에 실패하면 입력 화면을 보이고, 서버가 꺼짐이라 답하면 준비 중이 된다', async () => {
    server.use(http.get(AVAILABILITY, () => HttpResponse.error()));
    post(SEND, () => fail(503, 'PASSWORD_RESET_DISABLED'));
    await openEmailStep();
    askCode();

    expect(
      await screen.findByText(/비밀번호 찾기는 아직 준비 중이에요/)
    ).toBeVisible();
  });
});

describe('뒤로 갔다 돌아온 화면', () => {
  afterEach(() => vi.restoreAllMocks());

  it('보내는 중인 요청이 남아 있으면 번호 화면의 바꾸기 단추는 눌리지 않고 돌지 않는다', async () => {
    await openCodeStep();
    goTo('email');
    const release = held(SEND);
    askCode('other@example.com');
    goTo('code');

    const change = screen.getByRole('button', { name: /비밀번호 바꾸기/ });
    expect(change).toBeDisabled();
    expect(change).not.toHaveAttribute('aria-busy');
    release();
    await waitFor(() => expect(change).toBeEnabled());
  });

  it('번호를 다시 받는 동안 바꾸기 단추는 눌리지 않고 돌지 않는다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openCodeStep();
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    const release = held(SEND);
    press('번호 다시 받기');

    const change = screen.getByRole('button', { name: /비밀번호 바꾸기/ });
    expect(change).toBeDisabled();
    expect(change).not.toHaveAttribute('aria-busy');
    release();
    await waitFor(() => expect(change).toBeEnabled());
    vi.useRealTimers();
  });

  it('번호 확인과 바꾸기를 보내는 동안에는 돈다', async () => {
    await openCodeStep();
    const release = held(CONFIRM);
    submit();

    const change = screen.getByRole('button', { name: /비밀번호 바꾸기/ });
    expect(change).toHaveAttribute('aria-busy', 'true');
    release();
    await screen.findByRole('heading', { name: /바꿨어요|비밀번호/ });
  });

  it('같은 이메일로 다시 보내면 다시 보냈다고 알린다', async () => {
    await openCodeStep();
    expect(toast).not.toHaveBeenCalled();
    goTo('email');
    press('번호 받기');
    await screen.findByRole('heading', {
      name: '메일로 받은 번호를 넣어 주세요',
    });

    expect(sent).toHaveLength(2);
    expect(toast).toHaveBeenCalledWith('번호를 다시 보냈어요', {
      plain: true,
    });
  });

  it('실패 글은 그 화면으로 돌아오면 다시 보이고 다른 화면에는 안 보인다', async () => {
    post(CONFIRM, () => fail(500, 'INTERNAL'));
    await openCodeStep();
    submit();
    const text = (await screen.findByRole('alert')).textContent!;

    goTo('email');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    goTo('code');
    expect(screen.getByRole('alert')).toHaveTextContent(text);
  });
});

/** 응답을 잡아 두었다가 `release` 를 부를 때 내보낸다. */
const held = (url: string, respond: () => Response = () => ok()) => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  server.use(
    http.post(url, async ({ request }) => {
      sent.push({
        path: new URL(request.url).pathname,
        body: await request.json(),
      });
      await gate;
      return respond();
    })
  );
  return () => release();
};
const goTo = (step: 'email' | 'code') =>
  act(() => {
    window.dispatchEvent(
      new PopStateEvent('popstate', {
        state: step === 'code' ? { findPasswordStep: 'code' } : null,
      })
    );
  });
/** 잡아 둔 응답이 화면까지 닿게 한다. */
const settle = (spy: { mock: { results: { value: unknown }[] } }) =>
  act(async () => {
    await Promise.resolve(spy.mock.results.at(-1)?.value).catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe('늦은 응답과 단계 이동', () => {
  afterEach(() => vi.restoreAllMocks());

  it('뒤로 간 뒤 늦게 온 실패는 이메일 칸에 붙지 않고, 기다리는 동안 번호 받기는 도는 것으로 보인다', async () => {
    const confirm = vi.spyOn(passwordResetRepository, 'confirm');
    const release = held(CONFIRM, () => fail(500, 'INTERNAL'));
    await openCodeStep();
    submit();
    await waitFor(() => expect(sent).toHaveLength(2));

    goTo('email');
    const ask = screen.getByRole('button', { name: /번호 받기/ });
    expect(ask).toBeDisabled();
    expect(ask).toHaveAttribute('aria-busy', 'true');

    release();
    await settle(confirm);
    await waitFor(() => expect(ask).toBeEnabled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('이메일')).not.toHaveAttribute('aria-invalid');
  });

  it('다른 이메일로 보내기에 실패하고 앞으로 가면 번호를 받은 이메일이 보이고 그 이메일로 바꾼다', async () => {
    await openCodeStep();
    goTo('email');
    post(SEND, () => fail(502, 'BACKEND_UNREACHABLE'));
    askCode('other@example.com');
    await screen.findByRole('alert');

    goTo('code');
    expect(screen.getByRole('heading').nextElementSibling).toHaveTextContent(
      EMAIL
    );
    expect(screen.queryByText('other@example.com')).not.toBeInTheDocument();
    submit();
    await screen.findByRole('heading', { name: '비밀번호를 바꿨어요' });
    expect(sent.at(-1)?.body).toMatchObject({ email: EMAIL });
  });

  it('화면을 떠난 뒤 온 성공 응답은 방문 기록을 쌓지 않는다', async () => {
    const send = vi.spyOn(passwordResetRepository, 'sendCode');
    const push = vi.spyOn(window.history, 'pushState');
    const release = held(SEND);
    const view = render(<FindPassword />);
    await screen.findByLabelText('이메일');
    askCode();
    await waitFor(() => expect(sent).toHaveLength(1));

    view.unmount();
    release();
    await settle(send);
    expect(push).not.toHaveBeenCalled();
  });

  it('단계가 바뀌면 새 제목으로 포커스를 옮기고, 처음 연 화면은 옮기지 않는다', async () => {
    await openEmailStep();
    expect(document.body).toHaveFocus();

    askCode();
    const title = await screen.findByRole('heading', {
      name: '메일로 받은 번호를 넣어 주세요',
    });
    await waitFor(() => expect(title).toHaveFocus());
    goTo('email');
    expect(
      screen.getByRole('heading', { name: '비밀번호 찾기' })
    ).toHaveFocus();
  });

  it('켜짐 확인이 끝나지 않아도 몇 초 뒤 입력 화면을 보인다', async () => {
    vi.useFakeTimers();
    vi.spyOn(passwordResetRepository, 'isEnabled').mockReturnValue(
      new Promise<boolean>(() => {})
    );
    render(<FindPassword />);
    expect(screen.queryByLabelText('이메일')).not.toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(AVAILABILITY_WAIT_MS));
    expect(screen.getByLabelText('이메일')).toBeVisible();
    expect(screen.getByLabelText('이메일')).toHaveAttribute(
      'data-clarity-mask',
      'true'
    );
  });

  it('늦게 온 꺼짐 답은 입력 화면을 연 뒤에도 준비 중으로 바꾼다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.get(AVAILABILITY, async () => {
        await gate;
        return ok({ enabled: false });
      })
    );
    render(<FindPassword />);
    await act(() => vi.advanceTimersByTimeAsync(AVAILABILITY_WAIT_MS));
    expect(screen.getByLabelText('이메일')).toBeVisible();

    release();
    expect(
      await screen.findByText(/비밀번호 찾기는 아직 준비 중이에요/)
    ).toBeVisible();
    expect(screen.queryByLabelText('이메일')).not.toBeInTheDocument();
  });

  it('남은 초는 잠금 시각이 바뀐 첫 그림에서도 크게 나오지 않는다', () => {
    vi.useFakeTimers();
    const seen: number[] = [];
    const { rerender } = renderHook(
      ({ until }) => {
        const left = useSecondsLeft(until);
        seen.push(left);
        return left;
      },
      { initialProps: { until: 0 } }
    );

    vi.setSystemTime(Date.now() + 120_000);
    rerender({ until: Date.now() + 42_000 });
    expect(Math.max(...seen)).toBe(42);
  });

  it('맨 아래 오류는 바꾸기 단추와 이어진다', async () => {
    post(CONFIRM, () => fail(500, 'INTERNAL'));
    await openCodeStep();
    submit();
    await screen.findByRole('alert');

    expect(
      screen.getByRole('button', { name: '비밀번호 바꾸기' })
    ).toHaveAccessibleDescription(/^비밀번호를 바꾸지 못했어요/);
  });
});

describe('로그인의 비밀번호 찾기 링크(C25)', () => {
  const link = () => screen.queryByRole('link', { name: '비밀번호 찾기' });

  it('확인 전에는 숨기고 켜짐일 때만 보인다', async () => {
    render(<FindPasswordLink />);
    expect(link()).not.toBeInTheDocument();
    await waitFor(() => expect(link()).toHaveAttribute('href', '/find-pw'));
  });

  it.each([
    ['꺼짐', () => ok({ enabled: false })],
    ['확인 실패', () => fail(500, 'INTERNAL')],
    ['모양이 다른 응답', () => ok({})],
  ])('%s 이면 숨긴다', async (_, respond) => {
    server.use(http.get(AVAILABILITY, () => respond()));
    const asked = vi.spyOn(passwordResetRepository, 'isEnabled');
    render(<FindPasswordLink />);

    // 조회가 끝나 화면에 반영된 것을 확인한 뒤 본다.
    await act(async () => {
      await asked.mock.results[0]?.value.catch(() => {});
    });
    expect(asked).toHaveBeenCalledTimes(1);
    expect(link()).not.toBeInTheDocument();
    asked.mockRestore();
  });
});
