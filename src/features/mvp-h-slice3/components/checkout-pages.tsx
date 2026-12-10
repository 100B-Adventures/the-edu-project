'use client';

import { useEffect, useState } from 'react';

import { useSearchParams } from 'next/navigation';
import Script from 'next/script';

import { repository as courseRepository } from '@/entities/course';
import type { CourseOrderCreateResult, CourseProduct } from '@/entities/course';
import { useOnline } from '@/shared/components/screen-state';
import { isAxiosError } from 'axios';

import { type SalesOffers, loadSalesOffers } from '../hooks/use-sales-offers';
import {
  CheckoutCodeBox,
  CheckoutCoursePicker,
  CheckoutNotice,
  CheckoutPayMethods,
  CheckoutProductCard,
  CheckoutProductChoice,
  PAY_METHODS,
  courseChoices,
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

/** 토스가 failUrl 로 돌려주는 code 를 한 줄로 푼다(시안 E-CHK-1: 사유는 코드별 한 줄). */
export const payFailReason = (code: string | null) => {
  if (!code) return '';
  if (code === 'PAY_PROCESS_CANCELED' || code === 'USER_CANCEL')
    return '결제를 취소했어요. 결제된 금액은 없어요.';
  if (code === 'PAY_PROCESS_ABORTED')
    return '결제가 중간에 멈췄어요. 결제된 금액은 없어요.';
  if (code.startsWith('REJECT_') || code === 'INVALID_CARD_COMPANY')
    return '카드사에서 승인하지 않았어요. 다른 카드로 다시 시도해 보세요.';
  return '결제가 끝나지 않았어요. 결제된 금액은 없어요.';
};

/** 친구 코드를 서버가 쓸 수 없다고 한 응답인지(만료·없는 코드). */
const isCodeProblem = (error: unknown) => {
  if (!isAxiosError(error)) return false;
  const status = error.response?.status;
  const code = String(error.response?.data?.code ?? '');
  return (
    (status === 400 || status === 404 || status === 409 || status === 410) &&
    /SHARE|REFERRAL|FRIEND|COUPON|PROMO/.test(code)
  );
};

export const CheckoutPage = () => {
  const params = useSearchParams();
  const online = useOnline();
  const failCode = params.get('code');
  const [codeProblem, setCodeProblem] = useState('');
  const courseId = Number(params.get('courseId'));
  const selectedProductId = Number(params.get('productId'));
  const friendCode = params.get('ref') ?? '';
  const [products, setProducts] = useState<CourseProduct[]>([]);
  const [offers, setOffers] = useState<SalesOffers>({
    program: null,
    ebook: null,
  });
  useEffect(() => {
    let active = true;
    void loadSalesOffers()
      .then((next) => active && setOffers(next))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const [productId, setProductId] = useState(selectedProductId);
  const [order, setOrder] = useState<CourseOrderCreateResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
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
      .catch(() => {
        setLoadFailed(true);
        setError(
          '상품 정보를 불러오지 못했어요. 결제되지 않았어요. 잠시 뒤 다시 결제해 주세요.'
        );
      });
  }, [courseId, productId]);

  const createOrder = async () => {
    if (!productId) return null;
    setBusy(true);
    setError('');
    try {
      let created: CourseOrderCreateResult;
      try {
        created = await courseRepository.createCourseOrder({
          courseId,
          productId,
          shareCode: friendCode || undefined,
        });
      } catch (caught) {
        if (!friendCode || !isCodeProblem(caught)) throw caught;
        // 시안 E-CHK-4: 쓸 수 없는 코드는 결제를 막지 않고 정가로 다시 주문한다.
        setCodeProblem(
          '이 코드는 쓸 수 없어요. 결제는 정가로 이어갈 수 있어요'
        );
        created = await courseRepository.createCourseOrder({
          courseId,
          productId,
        });
      }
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
        failUrl: `${window.location.origin}/checkout?courseId=${courseId}&productId=${productId}${friendCode ? `&ref=${encodeURIComponent(friendCode)}` : ''}`,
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
          disabled={!online || (order ? false : !productId || !validCourse)}
          digital={planType === 'SELF_PACED'}
          agreed={agreed}
          retry={Boolean(failCode)}
          loading={!order && !selected && validCourse && Boolean(productId)}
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
            {!order && (
              <CheckoutCoursePicker choices={courseChoices(offers, courseId)} />
            )}
            {!order && products.length > 0 && (
              <CheckoutProductChoice
                products={products}
                productId={productId}
                onChange={setProductId}
              />
            )}
            {friendCode && (
              <CheckoutCodeBox
                code={friendCode}
                problem={codeProblem || undefined}
              />
            )}
            {!online ? (
              <CheckoutNotice
                tone="wait"
                title="확인 중이에요"
                description="인터넷이 끊겼어요. 연결되면 결제 상태를 다시 확인해요. 그동안 결제 버튼은 잠겨 있어요."
              />
            ) : error ? (
              <CheckoutNotice
                tone="error"
                title={
                  loadFailed
                    ? '불러오지 못했어요 · 다시'
                    : '결제가 끝나지 않았어요'
                }
                description={error}
              />
            ) : failCode ? (
              <CheckoutNotice
                tone="error"
                title="결제가 끝나지 않았어요"
                description={`${payFailReason(failCode)} 같은 상품·금액으로 다시 결제할 수 있어요.`}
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
