import { isAxiosError } from 'axios';

/** 실패 안내를 직접 띄우는 화면의 요청 설정. 공통 네트워크·5xx 안내를 끈다. */
export const OWN_NOTICE = { ownNotice: true } as const;

/**
 * 네트워크 끊김·5xx 는 HTTP 인터셉터가 공통 안내를 이미 띄운다(shared/api/http/interceptors.ts).
 * 화면의 onError 는 이때 알림을 하나 더 띄우지 않는다.
 * suppressGlobalErrorToast 나 quietErrorCode 로 공통 안내를 끈 요청의 onError 에는 쓰지 않는다(안내가 하나도 안 뜬다).
 */
export const isGloballyNotified = (error: unknown) =>
  isAxiosError(error) &&
  (!error.response || (error.response.status ?? 0) >= 500);
