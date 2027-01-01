'use client';

import type React from 'react';

import Link from 'next/link';

import type { CourseProduct } from '@/entities/course';
import { planTypeLabel } from '@/features/course/lib/format';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Card } from '@/shared/components/ui/card';

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

export const PAY_METHODS = ['카카오페이', '토스페이', '카드'] as const;

/** 시안 checkout.html `PROD`: 상품마다 이름·보조 줄·그림이 정해져 있다(A035). */
const PRODUCT_COPY = {
  ebook: {
    name: '당신은 1등급을 원하지 않는다 · 이론편',
    sub: 'PDF · 내 서재에 바로',
  },
  program: {
    name: '58일 프로그램 5기',
    sub: '선생님 확인 뒤 시작 · 시작 전 전액 환불',
  },
} as const;

/** 위쪽 상품 카드: 지금 고른 상품의 이름과 가격. */
export const CheckoutProductCard = ({
  title,
  product,
}: {
  title: string | null;
  product: CourseProduct | undefined;
}) => {
  const kind = product?.planType === 'SELF_PACED' ? 'ebook' : 'program';
  const copy = PRODUCT_COPY[kind];
  return (
    <Card
      data-testid="checkout-product"
      roomy
    >
      <Card.Header className="mb-0! items-center gap-4">
        {!product ? (
          // 상품이 오기 전에는 그림을 정할 수 없다. 이때 program 그림(교실)을 먼저 그리면 전자책 결제에서 교실이 번쩍 보이고, 느린 화면은 그 그림에서 멈춘다(QA C7).
          <div
            aria-hidden
            data-testid="checkout-product-image-loading"
            className="rounded-card bg-gray-2 aspect-3/4 w-24 shrink-0"
          />
        ) : kind === 'program' && product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- 서버가 준 상품 이미지 URL
          <img
            src={product.imageUrl}
            alt=""
            data-testid="checkout-product-image"
            className="rounded-card aspect-3/4 w-24 shrink-0 object-cover"
          />
        ) : (
          <OdokImage
            key={kind}
            src={
              kind === 'ebook'
                ? ODOK_ASSETS.illust.ebookHero
                : ODOK_ASSETS.illust.studyRoom
            }
            alt={kind === 'ebook' ? '전자책 표지' : '58일 프로그램'}
            data-testid="checkout-product-image"
            className="rounded-card aspect-3/4 w-24 shrink-0 object-cover"
          />
        )}
        <div className="mr-auto">
          <Card.Title className="text-[length:var(--text-odok-card-head)] font-bold">
            {product ? copy.name : (title ?? '상품')}
          </Card.Title>
          {product && (
            <p className="font-caption-heading text-gray-9 min-w-0">
              {copy.sub}
            </p>
          )}
        </div>
      </Card.Header>
    </Card>
  );
};

export type CourseChoice = {
  key: 'ebook' | 'program';
  label: string;
  sub: string;
  href: string;
  selected: boolean;
};

/** FDD CK1(3.1.9 checkout.html:58): 개념노트 전자책 ↔ 58일 프로그램 4기. 판매 중인 코스만 칸이 된다. */
export const courseChoices = (
  offers: {
    ebook: { courseId: number; productId: number } | null;
    program: { courseId: number; productId: number } | null;
  },
  courseId: number
): CourseChoice[] => {
  const make = (
    key: CourseChoice['key'],
    label: string,
    sub: string,
    offer: { courseId: number; productId: number } | null
  ): CourseChoice[] =>
    offer
      ? [
          {
            key,
            label,
            sub,
            href: `/checkout?courseId=${offer.courseId}&productId=${offer.productId}`,
            selected: offer.courseId === courseId,
          },
        ]
      : [];
  return [
    ...make('ebook', '전자책 이론편', '바로 열림', offers.ebook),
    ...make('program', '58일 프로그램 5기', '선생님 확인 뒤', offers.program),
  ];
};

export const CheckoutCoursePicker = ({
  choices,
}: {
  choices: CourseChoice[];
}) =>
  choices.length < 2 ? null : (
    <nav
      aria-label="상품 바꾸기"
      data-testid="checkout-course-picker"
      className="gap-content-gap grid grid-cols-2"
    >
      {choices.map((choice) => (
        <Link
          key={choice.key}
          href={choice.href}
          aria-current={choice.selected ? 'true' : undefined}
          className={`rounded-section min-h-touch-min font-body2-heading text-text-main flex flex-col items-start justify-center border-[1.5px] bg-white p-3.5 text-left ${
            choice.selected
              ? 'border-orange-9 ring-orange-9 ring-[1.5px]'
              : 'border-line-line1'
          }`}
        >
          {choice.label}
          <span className="font-caption-heading text-gray-9">{choice.sub}</span>
        </Link>
      ))}
    </nav>
  );

/** 상품 고르기: 시안의 2칸 선택. 상품이 하나면 한 칸. */
export const CheckoutProductChoice = ({
  products,
  productId,
  onChange,
}: {
  products: CourseProduct[];
  productId: number;
  onChange: (id: number) => void;
}) => (
  <div
    role="radiogroup"
    aria-label="상품"
    data-testid="checkout-choice"
    className="gap-content-gap grid grid-cols-2"
  >
    {products.map((product) => (
      <label
        key={product.productId}
        className="border-line-line2 rounded-card min-h-touch-min p-card-pad has-[:checked]:border-orange-10 flex cursor-pointer flex-col border bg-white"
      >
        <span className="font-body2-heading text-text-main">
          {planTypeLabel(product.planType)}
        </span>
        <span className="font-caption-normal text-gray-9">
          {won(product.price)}
        </span>
        <input
          type="radio"
          name="product"
          className="sr-only"
          checked={productId === product.productId}
          onChange={() => onChange(product.productId)}
        />
      </label>
    ))}
  </div>
);

/** 할인 코드: 친구 링크로 들어온 코드가 있을 때만. 적용 여부와 금액은 서버가 확정한다. */
export const CheckoutCodeBox = ({
  code,
  problem,
}: {
  code: string;
  /** 서버가 코드를 쓸 수 없다고 한 경우의 한 줄(시안 E-CHK-4). 결제는 막지 않는다. */
  problem?: string;
}) => (
  <Card
    data-testid="checkout-code"
    roomy
  >
    <Card.Title>할인 코드</Card.Title>
    <p className="font-body2-heading text-text-main mt-content-gap border-line-line2 rounded-card p-card-pad border">
      {code}
    </p>
    {problem ? (
      <p
        role="alert"
        data-testid="checkout-code-problem"
        className="font-caption-heading text-system-warning mt-content-gap"
      >
        {problem}
      </p>
    ) : (
      <p className="font-caption-normal text-gray-9 mt-content-gap">
        친구 코드가 입력됐어요. 적용 여부와 최종 금액은 결제할 때 확인해요.
      </p>
    )}
  </Card>
);

/** 결제 수단 3열. 선택은 화면 표시이고 결제창은 토스가 연다(요청 본문은 그대로). */
export const CheckoutPayMethods = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (method: string) => void;
}) => (
  <Card
    data-testid="checkout-methods"
    roomy
  >
    <Card.Title className="mb-grid-gap">결제 수단</Card.Title>
    <div
      role="radiogroup"
      aria-label="결제 수단"
      className="gap-content-gap grid grid-cols-3"
    >
      {PAY_METHODS.map((method) => (
        <label
          key={method}
          className="border-line-line2 rounded-card min-h-control-md font-body2-heading text-text-main has-[:checked]:border-orange-10 has-[:checked]:bg-orange-1 has-[:checked]:text-orange-11 flex cursor-pointer items-center justify-center border"
        >
          {method}
          <input
            type="radio"
            name="pay-method"
            className="sr-only"
            checked={value === method}
            onChange={() => onChange(method)}
          />
        </label>
      ))}
    </div>
  </Card>
);

/** 오류·확인 중 안내 카드(시안 E-CHK-1, E-CHK-2). */
export const CheckoutNotice = ({
  tone,
  title,
  description,
  action,
}: {
  tone: 'error' | 'wait';
  title: string;
  description: string;
  action?: React.ReactNode;
}) => (
  <Card
    data-testid={tone === 'error' ? 'checkout-error' : 'checkout-wait'}
    role={tone === 'error' ? 'alert' : 'status'}
    roomy
    className={tone === 'error' ? 'border-system-warning' : 'bg-orange-1'}
  >
    <Card.Title
      className={tone === 'error' ? 'text-system-warning' : 'text-text-main'}
    >
      {title}
    </Card.Title>
    <Card.Description>{description}</Card.Description>
    {action && <div className="mt-content-gap">{action}</div>}
  </Card>
);
