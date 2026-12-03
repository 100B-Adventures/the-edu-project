'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Script from 'next/script';

import { repository as courseRepository } from '@/entities/course';
import type { CourseOrderCreateResult, CourseProduct } from '@/entities/course';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { isAxiosError } from 'axios';

import { slice3Repository } from '../api/slice3.repository';
import {
  CheckoutCodeBox,
  CheckoutNotice,
  CheckoutPayMethods,
  CheckoutProductCard,
  CheckoutProductChoice,
  PAY_METHODS,
} from './checkout-parts';
import { CheckoutSummary } from './checkout-summary';
import { Slice3Page, Slice3Status } from './slice3-layout';

type TossPayment = {
  requestPayment(input: {
    method: 'CARD';
    amount: { currency: 'KRW'; value: number };
    orderId: string;
    orderName: string;
    successUrl: string;
    failUrl: string;
    customerEmail?: string;
    customerName?: string;
  }): Promise<void>;
};

declare global {
  interface Window {
    TossPayments?: (clientKey: string) => {
      payment(input: { customerKey: string }): TossPayment;
    };
  }
}

export const CheckoutPage = () => {
  const params = useSearchParams();
  const courseId = Number(params.get('courseId'));
  const selectedProductId = Number(params.get('productId'));
  const friendCode = params.get('ref') ?? '';
  const [products, setProducts] = useState<CourseProduct[]>([]);
  const [productId, setProductId] = useState(selectedProductId);
  const [order, setOrder] = useState<CourseOrderCreateResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [payMethod, setPayMethod] = useState<string>(PAY_METHODS[0]);

  useEffect(() => {
    if (!Number.isInteger(courseId) || courseId <= 0) return;
    void courseRepository
      .getCourseProducts(courseId)
      .then((items) => {
        setProducts(items);
        if (!productId && items[0]) setProductId(items[0].productId);
      })
      .catch(() => setError('상품 정보를 불러오지 못했어요.'));
  }, [courseId, productId]);

  const createOrder = async () => {
    if (!productId) return null;
    setBusy(true);
    setError('');
    try {
      const created = await courseRepository.createCourseOrder({
        courseId,
        productId,
        shareCode: friendCode || undefined,
      });
      setOrder(created);
      return created;
    } catch (caught) {
      if (isAxiosError(caught) && caught.response?.status === 401) {
        // 비회원이 결제를 시작하면 로그인으로 보내고, 로그인 뒤 같은 상품 결제 화면으로 돌아온다.
        window.location.assign(
          `/login?redirect=${encodeURIComponent(
            `/checkout?courseId=${courseId}&productId=${productId}${friendCode ? `&ref=${friendCode}` : ''}`
          )}`
        );
        return null;
      }
      setError('주문을 만들지 못했어요. 로그인과 수강 상태를 확인해 주세요.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const pay = async (target: CourseOrderCreateResult | null = order) => {
    if (!target) return;
    const order = target;
    const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ?? '';
    if (!clientKey.startsWith('test_ck_') || !window.TossPayments) {
      setError(
        '토스페이먼츠 시험 결제 키 또는 시험 모듈을 확인해 주세요. 실결제 키는 사용할 수 없어요.'
      );
      return;
    }
    const type = order.planType === 'SELF_PACED' ? 'ebook' : 'program';
    const payment = window.TossPayments(clientKey).payment({
      customerKey: `dedu-${order.orderId}`,
    });
    try {
      await payment.requestPayment({
        method: 'CARD',
        amount: { currency: 'KRW', value: order.amount },
        orderId: order.orderKey,
        orderName: order.courseTitle,
        successUrl: `${window.location.origin}/pay-done?type=${type}`,
        failUrl: `${window.location.origin}/checkout?courseId=${courseId}&productId=${productId}`,
        customerName: order.customerName,
      });
    } catch {
      setError(
        '결제창을 열지 못했어요. 결제되지 않았습니다. 잠시 뒤 다시 시도해 주세요.'
      );
    }
  };

  const selected = products.find((item) => item.productId === productId);
  const validCourse = Number.isInteger(courseId) && courseId > 0;
  const amount = order?.amount ?? selected?.price ?? 0;
  const planType = order?.planType ?? selected?.planType;

  return (
    <Slice3Page
      title="결제"
      width="narrow"
      asideRatio="aside-340"
      aside={
        <CheckoutSummary
          amount={amount}
          busy={busy}
          disabled={order ? false : !productId || !validCourse}
          digital={planType === 'SELF_PACED'}
          agreed={agreed}
          onAgreeChange={setAgreed}
          onSubmit={() =>
            void (order ? pay(order) : createOrder().then((made) => pay(made)))
          }
        />
      }
    >
      <Script
        src="https://js.tosspayments.com/v2/standard"
        strategy="afterInteractive"
      />
      <section
        aria-label="주문 내용"
        data-testid="checkout-form"
        className="gap-block-gap flex min-w-0 flex-col"
      >
        {!validCourse ? (
          <Slice3Status
            title="상품 주소를 확인해 주세요"
            description="판매 화면에서 다시 결제를 시작해 주세요."
          />
        ) : (
          <>
            <CheckoutProductCard
              title={order?.courseTitle ?? null}
              product={selected}
            />
            {!order && products.length > 0 && (
              <CheckoutProductChoice
                products={products}
                productId={productId}
                onChange={setProductId}
              />
            )}
            {friendCode && <CheckoutCodeBox code={friendCode} />}
            {error ? (
              <CheckoutNotice
                tone="error"
                title="결제가 끝나지 않았어요"
                description={error}
              />
            ) : busy ? (
              <CheckoutNotice
                tone="wait"
                title="결제를 확인하고 있어요"
                description="화면을 닫아도 돼요. 이중 결제는 안 되게 막아 뒀어요."
              />
            ) : null}
            <CheckoutPayMethods
              value={payMethod}
              onChange={setPayMethod}
            />
          </>
        )}
      </section>
    </Slice3Page>
  );
};

/** 결제·결제 완료 카드의 상품 그림(시안 checkout.html·pay-done.html `.pd img`·`.rc img`, 96px 3:4). */
const CheckoutProductThumb = ({ src, alt }: { src: string; alt: string }) => (
  <OdokImage
    src={src}
    alt={alt}
    data-testid="checkout-product-image"
    className="rounded-card aspect-[3/4] w-24 shrink-0 object-cover"
  />
);

export const PayDonePage = () => {
  const params = useSearchParams();
  const once = useRef(false);
  const [status, setStatus] = useState<
    'confirming' | 'activating' | 'done' | 'pending' | 'error'
  >('confirming');
  const type = params.get('type') === 'ebook' ? 'ebook' : 'program';

  useEffect(() => {
    if (once.current) return;
    once.current = true;
    const paymentKey = params.get('paymentKey') ?? '';
    const orderKey = params.get('orderId') ?? '';
    const amount = Number(params.get('amount'));
    if (
      !paymentKey ||
      !orderKey ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    ) {
      setStatus('error');
      return;
    }
    let active = true;
    const confirmAndWaitForAccess = async () => {
      try {
        await slice3Repository.confirmOrder(paymentKey, orderKey, amount);
        if (!active) return;
        setStatus('activating');
        for (let attempt = 0; attempt < 5; attempt += 1) {
          try {
            if (type === 'ebook') await slice3Repository.library();
            else await slice3Repository.program();
            if (active) setStatus('done');
            return;
          } catch {
            if (attempt < 4) {
              await new Promise((resolve) => window.setTimeout(resolve, 2000));
            }
          }
        }
        if (active) setStatus('pending');
      } catch {
        if (active) setStatus('error');
      }
    };
    void confirmAndWaitForAccess();
    return () => {
      active = false;
    };
  }, [params, type]);

  return (
    <Slice3Page
      eyebrow="결제 결과"
      title={
        status === 'done'
          ? '결제가 완료됐어요'
          : status === 'pending'
            ? '결제는 완료됐고 등록을 확인하고 있어요'
            : status === 'error'
              ? '결제 확인이 끝나지 않았어요'
              : '결제 접수를 확인하고 있어요'
      }
      description="브라우저 결과만 믿지 않고 서버가 주문 번호와 금액을 다시 확인합니다."
    >
      {(status === 'confirming' || status === 'activating') && (
        <Slice3Status
          title={status === 'confirming' ? '접수 확인 중' : '사용 권한 확인 중'}
          description="브라우저 결과가 아니라 서버 등록까지 확인하고 있어요. 최대 10초 걸릴 수 있어요."
        />
      )}
      {status === 'pending' && (
        <Slice3Status
          title="결제는 중복되지 않아요"
          description="다시 결제하지 마세요. 등록 확인이 늦어지고 있어 주문 내역을 먼저 확인해 주세요."
        />
      )}
      {status === 'error' && (
        <Slice3Status
          title="승인 여부를 확인해 주세요"
          description="다시 결제하지 말고 주문 내역을 먼저 확인해 주세요."
        />
      )}
      {status === 'done' && (
        <Card>
          <Card.Header>
            <CheckoutProductThumb
              src={
                type === 'ebook'
                  ? ODOK_ASSETS.illust.ebookHero
                  : ODOK_ASSETS.illust.studyRoom
              }
              alt={type === 'ebook' ? '전자책 표지' : '58일 프로그램'}
            />
            <div>
              <Card.Title>
                {type === 'ebook'
                  ? '내 서재에서 바로 읽을 수 있어요'
                  : '58일 사전 과제를 시작해 주세요'}
              </Card.Title>
              <Card.Description>
                결제 승인과 수강 등록이 함께 확인됐어요.
              </Card.Description>
            </div>
          </Card.Header>
          <Card.Footer>
            <Button
              asChild
              size="cta"
            >
              <Link
                href={
                  type === 'ebook' ? '/library' : '/dashboard/student/program'
                }
              >
                {type === 'ebook' ? '내 서재 열기' : '58일 진행표 열기'}
              </Link>
            </Button>
          </Card.Footer>
        </Card>
      )}
    </Slice3Page>
  );
};
