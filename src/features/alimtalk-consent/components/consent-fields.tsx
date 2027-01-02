'use client';

import { useEffect, useId, useRef } from 'react';

import { ErrorText } from '@/features/password-reset/components/parts';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib';
import { Check } from 'lucide-react';

import { type ConsentFieldError, formatPhone, toDigits } from '../lib/consent';
import { ALIMTALK_NOTICE, type AlimtalkRole } from '../lib/notice';

interface ConsentFieldsProps {
  role: AlimtalkRole;
  place: 'signup' | 'mypage';
  phone: string;
  consented: boolean;
  error: ConsentFieldError | null;
  /** 저장을 누른 횟수. 같은 오류로 다시 눌러도 그 칸으로 초점을 옮긴다. */
  attempt: number;
  /** 알림 발송 전이면 칸 맨 아래에 "준비 중" 글을 보인다. */
  preparing: boolean;
  onPhoneChange: (phone: string) => void;
  onConsentChange: (consented: boolean) => void;
  autoFocus?: boolean;
}

const PHONE_ERROR = {
  tel: '번호가 맞지 않아요. 010으로 시작하는 번호를 다시 확인해 주세요',
  empty: {
    signup:
      '알림을 받으려면 번호가 필요해요. 번호를 넣거나 "지금은 안 받을래요"를 눌러 주세요',
    // 마이페이지에는 "지금은 안 받을래요" 버튼이 없다.
    mypage: '알림을 받으려면 번호가 필요해요. 번호를 넣어 주세요',
  },
} as const;

const CONSENT_ERROR = {
  agree: '번호를 남기려면 여기에 동의해 주세요',
  old: '안내가 바뀌었어요. 다시 읽고 켜 주세요',
} as const;

const Term = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <>
    <dt className="text-gray-12 font-bold whitespace-nowrap">{title}</dt>
    <dd className="text-gray-9">{children}</dd>
  </>
);

/** 가입 화면과 마이페이지가 함께 쓰는 번호·동의 칸(시안 `Consent`). */
export const ConsentFields = ({
  role,
  place,
  phone,
  consented,
  error,
  attempt,
  preparing,
  onPhoneChange,
  onConsentChange,
  autoFocus = false,
}: ConsentFieldsProps) => {
  const id = useId();
  const phoneRef = useRef<HTMLInputElement>(null);
  const consentRef = useRef<HTMLButtonElement>(null);
  const phoneError =
    error === 'tel' || toDigits(phone).length > 11
      ? PHONE_ERROR.tel
      : error === 'empty'
        ? PHONE_ERROR.empty[place]
        : null;
  const consentError =
    error === 'agree' || error === 'old' ? CONSENT_ERROR[error] : null;

  useEffect(() => {
    if (autoFocus) phoneRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (error === 'tel' || error === 'empty') phoneRef.current?.focus();
    if (error === 'agree' || error === 'old') consentRef.current?.focus();
  }, [error, attempt]);

  return (
    <div
      className="border-gray-3 rounded-section shell:gap-card-pad-mobile shell:p-card-pad gap-content-gap p-card-pad-mobile grid border bg-white break-keep"
      data-testid="consent-fields"
    >
      <div className="gap-content-gap grid">
        <label
          htmlFor={`${id}-phone`}
          className="text-gray-12 max-shell:-mb-5.5 text-sm font-extrabold"
        >
          휴대폰 번호 <span className="text-gray-8 font-semibold">(선택)</span>
        </label>
        {/* name 을 두지 않는다. 화면이 준비되기 전에 제출돼도 번호가 주소에 실리지 않는다. */}
        <Input
          ref={phoneRef}
          id={`${id}-phone`}
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="010-0000-0000"
          value={phone}
          onChange={(event) => onPhoneChange(formatPhone(event.target.value))}
          aria-invalid={phoneError ? true : undefined}
          aria-describedby={phoneError ? `${id}-phone-error` : undefined}
          data-clarity-mask="true"
          className="rounded-button px-4 text-base font-semibold"
        />
        {phoneError && (
          <ErrorText
            id={`${id}-phone-error`}
            className="text-system-warning-text font-bold"
          >
            {phoneError}
          </ErrorText>
        )}
      </div>

      <div>
        <Button
          ref={consentRef}
          variant="unstyled"
          size="none"
          role="checkbox"
          aria-checked={consented}
          aria-invalid={consentError ? true : undefined}
          aria-describedby={consentError ? `${id}-consent-error` : undefined}
          onClick={() => onConsentChange(!consented)}
          className="gap-content-gap min-h-touch-min rounded-button flex w-full cursor-pointer items-start py-1.5 text-left"
        >
          <span
            aria-hidden
            className={cn(
              'rounded-checkbox flex size-6 shrink-0 items-center justify-center border-2',
              consented
                ? 'border-odok-ink bg-odok-ink text-white'
                : 'border-gray-7 text-transparent',
              consentError && 'border-system-warning'
            )}
          >
            <Check
              className="size-4"
              strokeWidth={3}
            />
          </span>
          <b className="text-gray-12 min-w-0 text-base leading-normal font-bold">
            {ALIMTALK_NOTICE.consentLabel}{' '}
            <span className="text-gray-8 font-semibold">(선택)</span>
          </b>
        </Button>
        {consentError && (
          <ErrorText
            id={`${id}-consent-error`}
            className="text-system-warning-text font-bold"
          >
            {consentError}
          </ErrorText>
        )}
      </div>

      <dl
        className={cn(
          'bg-gray-2 rounded-card shell:gap-x-card-pad-mobile shell:gap-y-content-gap shell:p-card-pad-mobile gap-x-block-gap gap-y-inline-gap px-block-gap grid grid-cols-[auto_minmax(0,1fr)] py-2.5 text-sm',
          error === 'old' && 'ring-odok-ink ring-2 ring-inset'
        )}
      >
        <Term title="쓰는 곳">
          <b>{ALIMTALK_NOTICE.usage[role]}</b>
          {ALIMTALK_NOTICE.usageSuffix}
        </Term>
        <Term title="받는 정보">{ALIMTALK_NOTICE.received}</Term>
        <Term title="보관">{ALIMTALK_NOTICE.retention}</Term>
        <Term title="동의 안 하면">
          <b>{ALIMTALK_NOTICE.refusal[place][role]}</b>
          {ALIMTALK_NOTICE.refusalSuffix}
        </Term>
      </dl>
      {preparing && (
        <p className="text-gray-8 text-sm">{ALIMTALK_NOTICE.preparing}</p>
      )}
    </div>
  );
};
