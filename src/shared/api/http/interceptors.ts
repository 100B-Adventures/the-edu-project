import { ensureRefreshSession } from '@/shared/api';
import { ShowErrorToast } from '@/shared/lib';
import { SESSION_COOKIE_MISSING } from '@/shared/lib/bff/session';
import { AuthError } from '@/shared/lib/error';
import {
  SESSION_EXPIRED,
  SESSION_EXPIRED_MESSAGE,
} from '@/shared/lib/errors/session-expired';
import { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

import { http } from './http.transport';

type RetryableConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
  suppressGlobalErrorToast?: boolean;
  ownNotice?: boolean;
  /** 이 오류 코드의 5xx 는 알림 없이 돌려준다. 호출한 쪽이 곧바로 다시 보내는 경우에 쓴다. */
  quietErrorCode?: string;
  /** 401 이어도 세션 갱신·만료 안내·로그인 이동 없이 돌려준다. 실패를 버려도 되는 곁가지 조회(측정)만 쓴다. */
  skipSessionRecovery?: boolean;
};

function getStatus(e: AxiosError) {
  return e.response?.status;
}

function isUnauthorized(e: AxiosError) {
  return getStatus(e) === 401;
}

function isRefreshCall(e: AxiosError, cfg: RetryableConfig) {
  const url = cfg.url ?? e.response?.config?.url ?? '';
  return url.includes('/auth/refresh');
}

function markRetry(cfg: RetryableConfig) {
  cfg._retry = true;
  return cfg;
}

/**
 * 로그인 쿠키가 사라진 API 요청은 미들웨어가 로그인 화면으로 돌려, 200 HTML 로 돌아온다.
 * 그대로 두면 저장이 성공으로 처리돼 입력칸이 비므로 실패로 바꾼다. 화면은 여기서 옮기지 않는다(글이 남아야 한다).
 */
function rejectHtmlResponse(response: AxiosResponse) {
  const type = String(response.headers?.['content-type'] ?? '');
  if (!type.includes('text/html')) return response;
  const url: string = response.request?.responseURL ?? '';
  if (url && !new URL(url, 'http://local').pathname.startsWith('/login')) {
    throw new Error('UNEXPECTED_HTML_RESPONSE');
  }
  throw new AuthError(SESSION_EXPIRED);
}

export const installHttpInterceptors = () => {
  const requestId = http.private.interceptors.request.use(
    (config) => {
      return config;
    },
    (error) => Promise.reject(error)
  );

  const responseId = http.private.interceptors.response.use(
    rejectHtmlResponse,

    async (error: AxiosError) => {
      const cfg = (error.config || {}) as RetryableConfig;

      // 1. 네트워크 에러
      if (!error.response) {
        if (cfg.ownNotice) throw error;
        ShowErrorToast(
          'NETWORK_ERROR',
          '네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
        );
        throw error;
      }

      // 2. 서버 장애
      if (getStatus(error)! >= 500) {
        if (cfg.suppressGlobalErrorToast || cfg.ownNotice) throw error;
        const code = (error.response.data as { code?: string } | undefined)
          ?.code;
        if (code && code === cfg.quietErrorCode) throw error;
        ShowErrorToast(
          'SERVER_ERROR',
          '잠시 문제가 생겼어요. 조금 뒤에 다시 해 주세요.'
        );
        throw error;
      }

      // 3. 401 refresh 실패
      if (isUnauthorized(error)) {
        if (cfg.skipSessionRecovery) throw error;

        // 로그인 쿠키가 없어 미들웨어가 막은 요청은, 갱신에 실패해도 화면을 옮기지 않는다(쓴 글이 남아야 한다).
        const cookieMissing =
          (error.response.data as { code?: string } | undefined)?.code ===
          SESSION_COOKIE_MISSING;
        if (cookieMissing && cfg._retry) throw new AuthError(SESSION_EXPIRED);

        if (cfg._retry || isRefreshCall(error, cfg)) {
          ShowErrorToast(SESSION_EXPIRED, SESSION_EXPIRED_MESSAGE);
          // TODO : 스토어 초기화

          if (typeof window !== 'undefined') {
            const currentPath = window.location.pathname;
            window.location.href = `/login?returnUrl=${currentPath}`;
          }
          throw new AuthError(SESSION_EXPIRED);
        }

        try {
          await ensureRefreshSession();
        } catch (refreshError) {
          // D-20: 갱신 자체가 거절되면 조용히 실패하지 않고 원인을 남긴 채 로그인으로 보낸다(만료·폐기 구분은 상태 코드로).
          // eslint-disable-next-line no-console -- D-20: 갱신 실패 원인(상태 코드)을 남기는 유일한 자리
          console.warn(
            '[auth] 세션 갱신 실패',
            getStatus(refreshError as AxiosError)
          );
          if (cookieMissing) throw new AuthError(SESSION_EXPIRED);
          ShowErrorToast(SESSION_EXPIRED, SESSION_EXPIRED_MESSAGE);
          if (typeof window !== 'undefined') {
            window.location.href = `/login?returnUrl=${window.location.pathname}`;
          }
          throw new AuthError(SESSION_EXPIRED);
        }
        return http.private(markRetry(cfg));
      }

      // 4. 그 외는 관여하지 않음
      throw error;
    }
  );

  return () => {
    http.private.interceptors.request.eject(requestId);
    http.private.interceptors.response.eject(responseId);
  };
};
