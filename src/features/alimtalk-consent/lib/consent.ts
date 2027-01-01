import {
  SESSION_EXPIRED_MESSAGE,
  isSessionExpiredError,
} from '@/shared/lib/errors/session-expired';
import { getApiError } from '@/shared/lib/get-api-error';
import { isAxiosError } from 'axios';

export const formatPhone = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length < 4) return digits;
  if (digits.length < 8) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  const middle = digits.length < 11 ? 6 : 7;
  return `${digits.slice(0, 3)}-${digits.slice(3, middle)}-${digits.slice(middle)}`;
};

export const toDigits = (value: string) => value.replace(/\D/g, '');

export const maskPhone = (value: string) =>
  formatPhone(value).replace(
    /^(\d{3})-?\d{3,4}-?(\d{4})$/,
    (_, head: string, tail: string) => `${head}-****-${tail}`
  );

export type ConsentFieldError = 'empty' | 'tel' | 'agree' | 'old';

/** 번호와 동의는 둘 다 있어야 저장된다. */
export const checkConsent = (
  phone: string,
  consented: boolean
): ConsentFieldError | null => {
  if (!phone) return 'empty';
  if (!/^01[016789]-?\d{3,4}-?\d{4}$/.test(phone)) return 'tel';
  return consented ? null : 'agree';
};

/** 서버가 칸을 지목해 거절한 경우만 돌려준다. 나머지는 null. */
export const consentFieldErrorOf = (
  error: unknown
): ConsentFieldError | null => {
  switch (getApiError(error)?.code) {
    case 'ALIMTALK_NOTICE_OUTDATED':
      return 'old';
    case 'ALIMTALK_PHONE_REQUIRED':
      return 'empty';
    case 'ALIMTALK_CONSENT_REQUIRED':
      return 'agree';
    default:
      return null;
  }
};

export const SERVICE_UNAVAILABLE =
  '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요';

export const consentSaveFailure = (error: unknown) => {
  if (isSessionExpiredError(error)) return SESSION_EXPIRED_MESSAGE;
  if (!isAxiosError(error)) return SERVICE_UNAVAILABLE;
  if (!error.response)
    return '저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요';
  if (error.response.status === 429) return '잠시 뒤에 다시 해 주세요';
  return SERVICE_UNAVAILABLE;
};
