'use client';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { Input } from '@/shared/components/ui/input';

import {
  COUPON_FAILURE_TEXT,
  type CouponFailure,
  canRequestReissue,
} from '../api/ebook-coupon.repository';

export type CouponState =
  | { kind: 'none' }
  | { kind: 'checking' }
  | { kind: 'ok'; normalized?: boolean }
  | { kind: 'fail'; failure: CouponFailure };

/** 시안 checkout.html `#cpbox`: 쿠폰 번호 12자리 + 적용. 안내 한 줄은 상태마다 다르다(AC-63f·63g·63z). */
export const CheckoutCouponBox = ({
  value,
  state,
  loginHref,
  reissueNote,
  onChange,
  onApply,
  onReissue,
}: {
  value: string;
  state: CouponState;
  /** 비회원이면 로그인 주소. 있으면 적용 대신 로그인으로 안내한다. */
  loginHref?: string;
  reissueNote: string;
  onChange: (next: string) => void;
  onApply: () => void;
  onReissue: () => void;
}) => {
  const failure = state.kind === 'fail' ? state.failure : null;
  return (
    <Card
      data-testid="checkout-coupon"
      roomy
    >
      <Card.Title className="mb-grid-gap">쿠폰</Card.Title>
      <div className="gap-content-gap flex">
        <Input
          aria-label="쿠폰 번호 12자리"
          placeholder="예: K7MQ-X4PR-9HTB"
          maxLength={14}
          value={value}
          aria-invalid={failure ? true : undefined}
          onChange={(event) => onChange(event.target.value)}
          className={`font-body1-heading uppercase ${
            state.kind === 'ok'
              ? 'border-system-success-text'
              : failure
                ? 'border-odok-bad focus-visible:border-odok-bad'
                : ''
          }`}
        />
        <Button
          type="button"
          variant="outlined"
          size="cta"
          className="border-line-line1"
          data-testid="checkout-coupon-apply"
          disabled={state.kind === 'checking' || !value.trim()}
          onClick={onApply}
        >
          적용
        </Button>
      </div>
      <p
        role="status"
        data-testid="checkout-coupon-message"
        className={`font-body2-heading mt-content-gap ${
          state.kind === 'ok'
            ? 'text-system-success-text'
            : failure
              ? 'text-odok-bad'
              : 'text-gray-9'
        }`}
      >
        {state.kind === 'checking' ? (
          '확인하고 있어요'
        ) : state.kind === 'ok' ? (
          state.normalized ? (
            '붙여 넣은 코드의 띄어쓰기와 소문자를 맞췄어요 · 실전편 메일 신청자 무료'
          ) : (
            '실전편 메일 신청자 무료 · 메일 링크로 들어와 자동 적용됐어요'
          )
        ) : failure ? (
          <>
            {COUPON_FAILURE_TEXT[failure]}
            {canRequestReissue(failure) && (
              <>
                {' · '}
                <Button
                  variant="unstyled"
                  size="none"
                  type="button"
                  data-testid="checkout-coupon-reissue"
                  className="text-orange-10 min-h-touch-min -my-2.5 inline-flex items-center align-baseline font-bold underline"
                  onClick={onReissue}
                >
                  쿠폰 다시 받기
                </Button>
              </>
            )}
          </>
        ) : (
          <>
            실전편 메일을 받았다면 메일 속 링크로 들어오면 무료예요{' · '}
            {/* 시안 checkout.html: 쿠폰이 없는 사람이 실전편을 받는 화면(pub.ebook)으로 간다. 결제를 시작하지 않는다. */}
            <Link
              href="/ebook"
              data-testid="checkout-coupon-get"
              className="text-orange-10 min-h-touch-min -my-2.5 inline-flex items-center align-baseline font-bold underline"
            >
              실전편 받기
            </Link>
          </>
        )}
      </p>
      {reissueNote && (
        <p
          role="status"
          data-testid="checkout-coupon-reissue-note"
          className="font-body2-heading text-gray-9 mt-content-gap"
        >
          {reissueNote}
        </p>
      )}
      {loginHref && (
        <p className="font-caption-normal text-gray-9 mt-content-gap">
          쿠폰은 로그인한 뒤에 적용돼요.{' '}
          <Link
            href={loginHref}
            className="text-orange-10 font-bold underline"
          >
            로그인
          </Link>
        </p>
      )}
    </Card>
  );
};

/** 시안 `#couponPolicy`: 58일 상품은 쿠폰 칸 대신 이 안내가 보인다(FDD AC-83h). */
export const CheckoutCouponPolicy = () => (
  <Card
    data-testid="checkout-coupon-policy"
    roomy
  >
    <Card.Title>58일 프로그램은 쿠폰 없이 결제해요</Card.Title>
    <p className="font-body2-heading text-text-main mt-content-gap">
      실전편 메일 쿠폰은 전자책 이론편 전용이에요. 레벨 테스트 공유 혜택은
      확정되면 결제 금액에 자동 반영돼요.
    </p>
  </Card>
);
