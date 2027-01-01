'use client';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { TouchCheckbox } from '@/shared/components/ui/touch-checkbox';

export type CheckoutSummaryProps = {
  /** 상품 금액(원). 주문 전에는 고른 상품 가격, 주문 뒤에는 서버 주문 금액. */
  amount: number;
  /** 할인 금액(원). 서버가 확정해 주기 전에는 0 이고 줄을 그리지 않는다. */
  discount?: number;
  busy: boolean;
  disabled: boolean;
  digital: boolean;
  agreed: boolean;
  /** 결제가 끝나지 않고 돌아왔으면 버튼 문구를 "다시 결제"로 바꾼다(시안 E-CHK-1). */
  retry?: boolean;
  /** 상품 금액이 정해지기 전(상품을 읽는 중)이면 버튼을 꺼 두고 '0원 결제하기' 를 보이지 않는다(R16-01). */
  loading?: boolean;
  /** 쿠폰이 적용돼 0원으로 담는 중(시안 `free`): 결제 수단 없이 '결제 없이 담기'. */
  free?: boolean;
  /** 담기 요청이 오래 걸리거나 저장에 실패해 같은 단추로 다시 받는 상태(시안 ce=save·timeout). */
  freeRetry?: boolean;
  /** 쿠폰 받기가 오래 걸리거나 저장에 실패했을 때 단추 위에 보이는 안내(시안 ce=timeout·save). */
  freeNote?: string;
  /** 쿠폰 번호를 적어 둔 채 로그인이 필요한 상태(시안 ce=login). */
  couponPending?: boolean;
  /** 비회원이면 로그인 주소. 있으면 결제 단추 대신 로그인 단추를 보인다(M10). */
  loginHref?: string;
  onAgreeChange: (value: boolean) => void;
  onSubmit: () => void;
};

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

/**
 * 지금 결제할 수 있는 빌드인지. 토스 시험 키(test_ck_)가 있을 때만 참이다.
 * 거짓이면 결제 단추를 잠그고 주문도 만들지 않으며, 시험 환경 안내도 보이지 않는다.
 */
export const isPaymentOpen = () =>
  (process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ?? '').startsWith('test_ck_');

export const CheckoutSummary = ({
  amount,
  discount = 0,
  busy,
  disabled,
  digital,
  agreed,
  retry = false,
  loading = false,
  free = false,
  freeRetry = false,
  freeNote = '',
  couponPending = false,
  loginHref,
  onAgreeChange,
  onSubmit,
}: CheckoutSummaryProps) => {
  const total = Math.max(amount - discount, 0);
  if (free) {
    return (
      <aside
        aria-label="주문 요약"
        data-testid="checkout-summary"
        className="border-line-line1 rounded-odok-panel flex min-w-0 flex-col gap-3 border bg-white p-5"
      >
        <div className="font-body2-heading text-gray-9 flex justify-between">
          <span>상품</span>
          <span>이론편 PDF</span>
        </div>
        <div className="font-body2-heading text-orange-10 flex justify-between">
          <span>실전편 메일 신청자 무료</span>
          <span />
        </div>
        <div
          className="border-line-line1 text-text-main pt-content-gap flex justify-between border-t text-[length:var(--text-odok-ptitle-sm)] font-black"
          aria-live="polite"
        >
          <span>낼 금액</span>
          <span>0원</span>
        </div>
        {freeNote && (
          <p
            role="alert"
            data-testid="checkout-free-note"
            className="font-body2-heading text-system-warning"
          >
            {freeNote}
          </p>
        )}
        <Button
          variant="key"
          size="checkout"
          data-testid="checkout-free-submit"
          onClick={onSubmit}
          isLoading={busy}
          disabled={disabled || busy}
          className="w-full"
        >
          {busy
            ? '내 서재에 넣는 중'
            : freeRetry
              ? '다시 받기'
              : '결제 없이 담기'}
        </Button>
        <p className="font-caption-normal text-gray-9 text-center">
          {busy
            ? '창을 닫지 말고 잠시만 기다려 주세요'
            : '결제 없이 바로 내 서재에 들어가요'}
        </p>
      </aside>
    );
  }
  const paymentOpen = isPaymentOpen();
  // 결제를 못 하는 빌드에서는 결제하러 로그인시키지 않는다. 쿠폰(0원 담기)을 적은 비회원의 로그인 길만 남긴다.
  const loginFirst = Boolean(loginHref) && (paymentOpen || couponPending);
  const buttonLabel = loading
    ? '상품을 불러오는 중이에요'
    : !paymentOpen
      ? '결제를 준비하고 있어요'
      : busy
        ? '확인 중이에요'
        : retry
          ? `${won(total)} 다시 결제`
          : `${won(total)} 결제하기`;
  return (
    <aside
      aria-label="주문 요약"
      data-testid="checkout-summary"
      className="border-line-line1 rounded-odok-panel flex min-w-0 flex-col gap-3 border bg-white p-5"
    >
      <div className="font-body2-heading text-gray-10 flex justify-between">
        <span>상품</span>
        <span>{loading ? '–' : won(amount)}</span>
      </div>
      {discount > 0 && (
        <div className="font-body2-heading text-orange-10 flex justify-between">
          <span>할인</span>
          <span>-{won(discount)}</span>
        </div>
      )}
      <div
        className="border-line-line1 text-text-main pt-content-gap flex justify-between border-t text-[length:var(--text-odok-ptitle-sm)] font-black"
        aria-live="polite"
      >
        <span>결제</span>
        <span>{loading ? '–' : won(total)}</span>
      </div>
      {loginFirst && loginHref ? (
        <>
          <p
            data-testid="checkout-login-note"
            className="font-body2-heading text-gray-9"
          >
            {couponPending
              ? '로그인이 필요해요. 로그인하면 이 화면으로 돌아와 쿠폰이 그대로 적용돼요.'
              : '로그인하면 이 화면으로 돌아와 이어서 결제할 수 있어요.'}
          </p>
          <Button
            asChild
            variant="key"
            size="checkout"
            className="w-full"
          >
            <Link
              href={loginHref}
              data-testid="checkout-login"
            >
              {couponPending ? '카카오로 로그인' : '로그인'}
            </Link>
          </Button>
          {couponPending && (
            <p className="font-caption-normal text-gray-9 text-center">
              가입하지 않았다면 같은 버튼으로 가입돼요
            </p>
          )}
        </>
      ) : (
        <Button
          variant="key"
          size="checkout"
          onClick={onSubmit}
          isLoading={busy}
          disabled={!paymentOpen || disabled || busy || loading || !agreed}
          className="w-full"
        >
          {buttonLabel}
        </Button>
      )}
      {/* 시안 .sum label: 네모 체크박스. 눈에 보이는 상자만 16px, 누르는 칸은 44px. */}
      <label className="font-caption-normal text-gray-9 flex cursor-pointer items-center">
        {/* 누르는 칸 44px 의 빈 왼쪽 14px 을 당겨 상자를 안내 글 왼쪽 선에 맞춘다(시안 .sum label). */}
        <span className="-ml-3.5 inline-flex">
          <TouchCheckbox
            boxClassName="size-4 rounded-xs!"
            aria-label="환불 안내 동의"
            checked={agreed}
            onChange={(event) => onAgreeChange(event.target.checked)}
          />
        </span>
        {digital
          ? '디지털 상품은 열람 뒤 환불이 어려워요'
          : '시작 전날까지 전액 환불'}
      </label>
      {paymentOpen && (
        <p
          data-testid="checkout-test-note"
          className="font-caption-normal text-gray-9"
        >
          토스페이먼츠 시험 환경에서만 열려요. 승인 전에는 수강 등록이 생기지
          않아요.
        </p>
      )}
    </aside>
  );
};
