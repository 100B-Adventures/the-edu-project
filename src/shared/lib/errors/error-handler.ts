import { ShowErrorToast, getApiError } from '@/shared/lib';

import { ApiErrorType } from './errors';
import {
  SESSION_EXPIRED,
  SESSION_EXPIRED_MESSAGE,
  isSessionExpiredError,
} from './session-expired';

// 아까 만든 타입 위치

interface ErrorActions {
  onField?: (message: string) => void;
  onContext?: (message: string) => void;
  onAuth?: (message: string) => void;
  onUnknown?: (message: string) => void;
  /** 로그인 만료. 주지 않으면 안내만 하고 화면을 그대로 둔다(쓰던 글 보존). */
  onSessionExpired?: () => void;
}

/**
 * API 에러를 분류하고 타입에 따른 공통 액션을 수행합니다.
 * @param error - mutation/query에서 넘어온 error 객체
 * @param classifier - 도메인별 에러 분류 함수 (classifyQnaError 등)
 * @param actions - 타입별로 실행할 콜백 함수들
 */

const shouldEnableSentry = process.env.NEXT_PUBLIC_ENABLE_SENTRY === 'true';

const captureGlobalError = async (error: unknown) => {
  if (!shouldEnableSentry) return;

  try {
    const Sentry = await import('@sentry/nextjs');
    Sentry.captureException(error);
  } catch {}
};

export const handleApiError = (
  error: unknown,
  classifier: (code?: string) => ApiErrorType,
  actions: ErrorActions
) => {
  if (isSessionExpiredError(error)) {
    ShowErrorToast(SESSION_EXPIRED, SESSION_EXPIRED_MESSAGE);
    actions.onSessionExpired?.();
    return;
  }

  const apiError = getApiError(error);

  // 1. API 에러 형식이 아닐 때
  if (!apiError) {
    void captureGlobalError(error);

    ShowErrorToast(
      'UNKNOWN',
      '네트워크 연결을 확인하거나 잠시 후 다시 시도해주세요.'
    );
    actions.onUnknown?.('Unknown Error');
    return;
  }

  const type = classifier(apiError.code);

  // 2. 일단 에러 메시지는 토스트로 공통 출력
  ShowErrorToast('API_ERROR', apiError.message);

  // 3. 타입별 액션 수행
  switch (type) {
    case 'FIELD':
      // 주로 편집 상태 유지, 필드 에러 표시
      actions.onField?.(apiError.message);
      break;

    case 'CONTEXT':
      // 주로 목록으로 리다이렉트
      actions.onContext?.(apiError.message);
      break;

    case 'AUTH':
      // 주로 권한 경고 후 초기화
      actions.onAuth?.(apiError.message);
      break;

    default:
      void captureGlobalError(error);
      actions.onUnknown?.(apiError.message);
      break;
  }
};

/** 안내는 화면이 직접 하고 이동만 공통 규칙을 따른다(토스트 없음). 로그인 만료는 화면을 두어 쓴 것을 남긴다. */
export const followApiError = (
  error: unknown,
  classifier: (code?: string) => ApiErrorType,
  actions: Pick<ErrorActions, 'onContext' | 'onAuth'>
) => {
  if (isSessionExpiredError(error)) return;
  const apiError = getApiError(error);
  const type = apiError && classifier(apiError.code);
  if (type === 'CONTEXT') actions.onContext?.(apiError!.message);
  else if (type === 'AUTH') actions.onAuth?.(apiError!.message);
  // 코드를 모르는 실패는 안내만 화면에 맡기고 기록은 남긴다.
  else if (!apiError || type === 'UNKNOWN') void captureGlobalError(error);
};
