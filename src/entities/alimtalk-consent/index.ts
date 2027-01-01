import { api } from '@/shared/api';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';
import { CommonResponse } from '@/types';

/** 계약 A2·A3 `/api/common/alimtalk-consent`, A1 의 `alimtalk`. */
export type AlimtalkConsent = {
  consented: boolean;
  phoneNumber: string | null;
  consentedAt: string | null;
  noticeVersion: string | null;
  sendingAvailable: boolean;
};

export type AlimtalkConsentInput = {
  consented: boolean;
  phoneNumber: string | null;
  noticeVersion: string;
};

const PATH = '/common/alimtalk-consent';

export const alimtalkConsentKey = ['alimtalk-consent'] as const;

export const alimtalkConsentRepository = {
  get: async () =>
    (await api.private.get<CommonResponse<AlimtalkConsent>>(PATH)).data,
  // 실패 안내는 칸 아래에 직접 보이므로 공통 네트워크·5xx 알림을 끈다.
  change: async (body: AlimtalkConsentInput) =>
    (
      await api.private.put<CommonResponse<AlimtalkConsent>>(
        PATH,
        body,
        OWN_NOTICE
      )
    ).data,
};
