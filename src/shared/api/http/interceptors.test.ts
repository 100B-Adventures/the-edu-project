import { beforeEach, describe, expect, it, vi } from 'vitest';

import { installHttpInterceptors } from './interceptors';

const mocks = vi.hoisted(() => {
  const privateClient = Object.assign(vi.fn(), {
    interceptors: {
      request: { use: vi.fn(), eject: vi.fn() },
      response: { use: vi.fn(), eject: vi.fn() },
    },
  });
  return {
    privateClient,
    showErrorToast: vi.fn(),
    refresh: vi.fn(),
    rejectHandler: undefined as
      | ((error: unknown) => Promise<unknown>)
      | undefined,
    successHandler: undefined as ((response: unknown) => unknown) | undefined,
  };
});

vi.mock('@/shared/api', () => ({ ensureRefreshSession: mocks.refresh }));
vi.mock('@/shared/lib', () => ({ ShowErrorToast: mocks.showErrorToast }));
vi.mock('@/shared/lib/error', () => ({
  AuthError: class AuthError extends Error {},
}));
vi.mock('./http.transport', () => ({
  http: { private: mocks.privateClient },
}));

describe('a-members-error 통합 경고 계약', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.privateClient.interceptors.request.use.mockReturnValue(1);
    mocks.privateClient.interceptors.response.use.mockImplementation(
      (
        success: (response: unknown) => unknown,
        reject: (error: unknown) => Promise<unknown>
      ) => {
        mocks.successHandler = success;
        mocks.rejectHandler = reject;
        return 2;
      }
    );
  });

  it('[a-members-error 정상] 일반 500 응답은 전역 서버 오류 토스트를 표시한다', async () => {
    installHttpInterceptors();
    const error = { config: {}, response: { status: 500, config: {} } };

    await expect(mocks.rejectHandler?.(error)).rejects.toBe(error);
    expect(mocks.showErrorToast).toHaveBeenCalledWith(
      'SERVER_ERROR',
      '잠시 문제가 생겼어요. 조금 뒤에 다시 해 주세요.'
    );
  });

  it('[a-members-error 거절] 화면 통합 경고가 있는 회원 조회 500은 별도 토스트를 표시하지 않는다', async () => {
    installHttpInterceptors();
    const error = {
      config: { suppressGlobalErrorToast: true },
      response: { status: 500, config: {} },
    };

    await expect(mocks.rejectHandler?.(error)).rejects.toBe(error);
    expect(mocks.showErrorToast).not.toHaveBeenCalled();
  });
});

describe('P-01 로그인 만료 뒤 API 응답', () => {
  const html = (path: string) => ({
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
    request: { responseURL: `http://localhost:3000${path}` },
  });

  beforeEach(() => {
    mocks.privateClient.interceptors.response.use.mockImplementation(
      (success: (response: unknown) => unknown) => {
        mocks.successHandler = success;
        return 2;
      }
    );
    installHttpInterceptors();
  });

  it('[P-01 거절] 로그인 화면 HTML 200 은 성공이 아니라 세션 만료 실패다', () => {
    expect(() => mocks.successHandler?.(html('/login?from=%2Fapi'))).toThrow(
      'SESSION_EXPIRED'
    );
  });

  it('[P-01 거절] 다른 화면 HTML 도 저장 성공으로 보지 않는다', () => {
    expect(() => mocks.successHandler?.(html('/403'))).toThrow(
      'UNEXPECTED_HTML_RESPONSE'
    );
  });

  it('[P-01 정상] JSON 과 빈 응답은 그대로 통과한다', () => {
    const json = {
      status: 200,
      headers: { 'content-type': 'application/json' },
    };
    const empty = { status: 204, headers: {} };
    expect(mocks.successHandler?.(json)).toBe(json);
    expect(mocks.successHandler?.(empty)).toBe(empty);
  });

  it.each([
    ['500', { status: 500, config: {} }],
    ['연결 끊김', undefined],
  ])(
    '[ownNotice 거절] 화면이 직접 알리는 요청의 %s 은 공통 안내를 띄우지 않는다',
    async (_, response) => {
      installHttpInterceptors();
      const error = { config: { ownNotice: true }, response };

      await expect(mocks.rejectHandler?.(error)).rejects.toBe(error);
      expect(mocks.showErrorToast).not.toHaveBeenCalled();
    }
  );
});

describe('로그인 쿠키만 없는 API 요청(401 SESSION_COOKIE_MISSING)', () => {
  const missing = (config: object = {}) => ({
    config,
    response: {
      status: 401,
      data: { code: 'SESSION_COOKIE_MISSING' },
      config: {},
    },
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.privateClient.interceptors.response.use.mockImplementation(
      (_: unknown, reject: (error: unknown) => Promise<unknown>) => {
        mocks.rejectHandler = reject;
        return 2;
      }
    );
    installHttpInterceptors();
  });

  it('갱신하고 같은 요청을 다시 보낸다', async () => {
    mocks.refresh.mockResolvedValue(undefined);
    mocks.privateClient.mockResolvedValue('ok');

    await expect(mocks.rejectHandler?.(missing())).resolves.toBe('ok');
    expect(mocks.privateClient).toHaveBeenCalledTimes(1);
  });

  it('갱신에 실패하면 화면을 옮기지 않고 알림 없이 만료 오류를 낸다', async () => {
    mocks.refresh.mockRejectedValue({ response: { status: 401 } });
    const before = window.location.href;
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(mocks.rejectHandler?.(missing())).rejects.toThrow(
      'SESSION_EXPIRED'
    );
    expect(window.location.href).toBe(before);
    expect(mocks.showErrorToast).not.toHaveBeenCalled();
    expect(mocks.privateClient).not.toHaveBeenCalled();
  });
});
