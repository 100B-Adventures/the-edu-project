import { api } from '@/shared/api';
import { isAxiosError } from 'axios';

/** FR-63 AC-63g: 쿠폰이 안 되는 이유 5종(+ 서버가 다른 상품 쿠폰이라고 한 경우). 화면 문구는 시안 3.1.9 그대로. */
export type CouponFailure =
  | 'NOT_FOUND'
  | 'EXPIRED'
  | 'USED'
  | 'OTHER_ACCOUNT'
  | 'RATE_LIMITED'
  | 'NOT_FOR_COURSE'
  | 'SAVE_FAILED';

export const COUPON_FAILURE_TEXT: Record<CouponFailure, string> = {
  NOT_FOUND: '없는 쿠폰이에요',
  EXPIRED: '기한이 지났어요',
  USED: '이미 쓴 쿠폰이에요',
  OTHER_ACCOUNT: '다른 계정에서 쓴 쿠폰이에요',
  RATE_LIMITED: '잠시 뒤 다시 입력해 주세요',
  NOT_FOR_COURSE: '이 상품에는 쓸 수 없는 쿠폰이에요',
  SAVE_FAILED: '저장하지 못했어요. 아직 주문은 만들어지지 않았어요',
};

const CODE_TO_FAILURE: Record<string, CouponFailure> = {
  EBOOK_COUPON_NOT_FOUND: 'NOT_FOUND',
  EBOOK_COUPON_EXPIRED: 'EXPIRED',
  EBOOK_COUPON_USED: 'USED',
  EBOOK_COUPON_OTHER_ACCOUNT: 'OTHER_ACCOUNT',
  EBOOK_COUPON_RATE_LIMITED: 'RATE_LIMITED',
  EBOOK_COUPON_NOT_FOR_COURSE: 'NOT_FOR_COURSE',
};

/** 서버가 준 쿠폰 오류 코드를 화면 분류로 바꾼다. 쿠폰 오류가 아니면 저장 실패다. */
export const couponFailureOf = (error: unknown): CouponFailure => {
  if (!isAxiosError(error)) return 'SAVE_FAILED';
  const code = String(error.response?.data?.code ?? '');
  return CODE_TO_FAILURE[code] ?? 'SAVE_FAILED';
};

/** 정정이 가능한 실패(기한·이미 씀)에서만 '쿠폰 다시 받기'를 보인다(시안 checkout.html:msg). */
export const canRequestReissue = (failure: CouponFailure | null) =>
  failure === 'EXPIRED' || failure === 'USED';

/** 붙여 넣은 코드의 띄어쓰기·소문자를 맞춘다(시안 ce=paste). 4자리마다 하이픈. */
export const formatCouponCode = (raw: string) => {
  const clean = raw.replace(/[\s-]/g, '').toUpperCase().slice(0, 12);
  return clean.replace(/(.{4})(?=.)/g, '$1-');
};

export const ebookCouponRepository = {
  /** 쿠폰이 쓸 수 있는지만 본다(쓴 것으로 바꾸지 않는다). 실패는 던진다. */
  check: async (code: string): Promise<void> => {
    await api.private.post('/student/ebook-coupons/check', { code });
  },
  /** 0원 주문을 만들고 이용권을 연다. */
  redeem: async (
    courseId: number,
    code: string,
    signal?: AbortSignal
  ): Promise<void> => {
    await api.private.post(
      '/student/ebook-coupons/redeem',
      { courseId, code },
      { signal }
    );
  },
  /** '쿠폰 다시 받기': 요청 기록만 남는다. 메일은 서버가 보내지 않는다. */
  requestReissue: async (): Promise<void> => {
    await api.private.post('/student/ebook-coupons/reissue-requests');
  },
};
