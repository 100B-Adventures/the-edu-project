'use client';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';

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
  onAgreeChange: (value: boolean) => void;
  onSubmit: () => void;
};

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

export const CheckoutSummary = ({
  amount,
  discount = 0,
  busy,
  disabled,
  digital,
  agreed,
  retry = false,
  loading = false,
  onAgreeChange,
  onSubmit,
}: CheckoutSummaryProps) => {
  const total = Math.max(amount - discount, 0);
  const buttonLabel = loading
    ? '상품을 불러오는 중이에요'
    : busy
    ? '확인 중이에요'
    : retry
      ? `${won(total)} 다시 결제`
      : `${won(total)} 결제하기`;
  return (
    <aside
      aria-label="주문 요약"
      data-testid="checkout-summary"
      className="border-line-line1 rounded-card p-card-pad gap-content-gap flex min-w-0 flex-col border bg-white"
    >
      <div className="font-body2-heading text-gray-9 flex justify-between">
        <span>상품</span>
        <span>{won(amount)}</span>
      </div>
      {discount > 0 && (
        <div className="font-body2-heading text-orange-10 flex justify-between">
          <span>할인</span>
          <span>-{won(discount)}</span>
        </div>
      )}
      <div
        className="border-line-line1 font-headline2-heading text-text-main pt-content-gap flex justify-between border-t"
        aria-live="polite"
      >
        <span>결제</span>
        <span>{won(total)}</span>
      </div>
      <Button
        size="cta"
        onClick={onSubmit}
        isLoading={busy}
        disabled={disabled || busy || loading || !agreed}
        className="w-full"
      >
        {buttonLabel}
      </Button>
      <label className="font-caption-normal text-gray-9 gap-content-gap flex items-center">
        <Checkbox
          checked={agreed}
          onCheckedChange={(value) => onAgreeChange(value === true)}
          aria-label="환불 안내 동의"
        />
        {digital
          ? '디지털 상품은 열람 뒤 환불이 어려워요'
          : '시작 전날까지 전액 환불'}
      </label>
      <p className="font-caption-normal text-gray-9">
        토스페이먼츠 시험 환경에서만 열려요. 승인 전에는 수강 등록이 생기지
        않아요.
      </p>
    </aside>
  );
};
