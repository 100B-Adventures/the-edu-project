import { ensureRefreshSession } from '@/shared/api';
import { ShowErrorToast } from '@/shared/lib';
import { AuthError } from '@/shared/lib/error';
import { AxiosError, InternalAxiosRequestConfig } from 'axios';

import { http } from './http.transport';

type RetryableConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
  suppressGlobalErrorToast?: boolean;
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

export const installHttpInterceptors = () => {
  const requestId = http.private.interceptors.request.use(
    (config) => {
      return config;
    },
    (error) => Promise.reject(error)
  );

  const responseId = http.private.interceptors.response.use(
    (response) => response,

    async (error: AxiosError) => {
      const cfg = (error.config || {}) as RetryableConfig;

      // 1. 네트워크 에러
      if (!error.response) {
        ShowErrorToast(
          'NETWORK_ERROR',
          '네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
        );
        throw error;
      }

      // 2. 서버 장애
      if (getStatus(error)! >= 500) {
        if (cfg.suppressGlobalErrorToast) throw error;
        ShowErrorToast('SERVER_ERROR', '서버 오류가 발생했습니다.');
        throw error;
      }

      // 3. 401 refresh 실패
      if (isUnauthorized(error)) {
        if (cfg._retry || isRefreshCall(error, cfg)) {
          ShowErrorToast(
            'SESSION_EXPIRED',
            '세션이 만료되었습니다. 다시 로그인해 주세요.'
          );
          // TODO : 스토어 초기화

          if (typeof window !== 'undefined') {
            const currentPath = window.location.pathname;
            window.location.href = `/login?returnUrl=${currentPath}`;
          }
          throw new AuthError('SESSION_EXPIRED');
        }

        try {
          await ensureRefreshSession();
        } catch (refreshError) {
          // D-20: 갱신 자체가 거절되면 조용히 실패하지 않고 원인을 남긴 채 로그인으로 보낸다(만료·폐기 구분은 상태 코드로).
          // eslint-disable-next-line no-console -- D-20: 갱신 실패 원인(상태 코드)을 남기는 유일한 자리
          console.warn('[auth] 세션 갱신 실패', getStatus(refreshError as AxiosError));
          ShowErrorToast(
            'SESSION_EXPIRED',
            '세션이 만료되었습니다. 다시 로그인해 주세요.'
          );
          if (typeof window !== 'undefined') {
            window.location.href = `/login?returnUrl=${window.location.pathname}`;
          }
          throw new AuthError('SESSION_EXPIRED');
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
