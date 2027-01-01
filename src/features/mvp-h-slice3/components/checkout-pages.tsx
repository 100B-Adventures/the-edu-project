'use client';

import { useEffect, useRef, useState } from 'react';

import { useRouter, useSearchParams } from 'next/navigation';
import Script from 'next/script';

import { repository as courseRepository } from '@/entities/course';
import type { CourseOrderCreateResult, CourseProduct } from '@/entities/course';
import { useSession } from '@/providers/session/session-context';
import { useOnline } from '@/shared/components/screen-state';
import { Button } from '@/shared/components/ui/button';
import {
  trackBeginCheckout,
  trackViewItem,
} from '@/shared/lib/analytics/funnel';
import { isAxiosError } from 'axios';

import {
  type CouponFailure,
  couponFailureOf,
  ebookCouponRepository,
  formatCouponCode,
} from '../api/ebook-coupon.repository';
import { slice3Repository } from '../api/slice3.repository';
import { type SalesOffers, loadSalesOffers } from '../hooks/use-sales-offers';
import {
  CheckoutCouponBox,
  CheckoutCouponPolicy,
  type CouponState,
} from './checkout-coupon';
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
import { CheckoutSummary, isPaymentOpen } from './checkout-summary';
import { Slice3Header, Slice3Page, Slice3Status } from './slice3-layout';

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

/** 쿠폰 담기 안내(시안 ce=timeout·save). 10초 넘도록 끝나지 않으면 오래 걸린다고 알린다. */
const FREE_TIMEOUT_MS = 10_000;
const FREE_NOTE_TIMEOUT =
  '처리가 오래 걸리고 있어요. 아직 주문은 만들어지지 않았어요. 같은 쿠폰으로 다시 받을 수 있어요.';
const FREE_NOTE_SAVE =
  '받기를 끝내지 못했어요. 주문은 만들어지지 않았어요. 같은 쿠폰으로 다시 받을 수 있어요.';

/** 토스가 failUrl 로 돌려주는 code 를 한 줄로 푼다(시안 E-CHK-1: 사유는 코드별 한 줄). */
const payFailReason = (code: string | null) => {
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
const COUPON_STORAGE_KEY = 'odok.checkout.coupon';
const COUPON_KEEP_MS = 30 * 60 * 1000;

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
  const router = useRouter();
  const { status: sessionStatus } = useSession();
  const authenticated = sessionStatus === 'authenticated';
  const paramCourseId = Number(params.get('courseId'));
  const selectedProductId = Number(params.get('productId'));
  const wantProgram = params.get('p') === 'p58';
  const friendCode = params.get('ref') ?? '';
  const [products, setProducts] = useState<CourseProduct[]>([]);
  const [offers, setOffers] = useState<SalesOffers>({
    program: null,
    ebook: null,
  });
  const [offersReady, setOffersReady] = useState(false);
  useEffect(() => {
    let active = true;
    void loadSalesOffers()
      .then((next) => active && setOffers(next))
      .catch(() => undefined)
      .finally(() => active && setOffersReady(true));
    return () => {
      active = false;
    };
  }, []);
  /** 상품 주소(courseId)가 없으면 시안처럼 전자책 이론편(없으면 58일)을 기본으로 연다. 홈·팝업의 '전자책 받기'가 이 길이다(M04·M94). */
  const defaultOffer = wantProgram
    ? (offers.program ?? offers.ebook)
    : (offers.ebook ?? offers.program);
  const hasParamCourse = Number.isInteger(paramCourseId) && paramCourseId > 0;
  const courseId = hasParamCourse
    ? paramCourseId
    : (defaultOffer?.courseId ?? 0);
  /** 사람이 상품 구성을 직접 고른 값. 강의 id 와 함께 묶어 둬서, 다른 강의로 갔다 돌아와도 남의 강의 값이 안 남는다. */
  const urlProductId =
    Number.isInteger(selectedProductId) && selectedProductId > 0
      ? selectedProductId
      : 0;
  const [picked, setPicked] = useState<{
    courseId: number;
    productId: number;
    urlProductId: number;
  } | null>(null);
  /** 고른 뒤에 주소의 productId 가 바뀌었으면 그 선택은 낡은 것이라 버린다(주소가 이긴다). */
  const pickedHere =
    picked &&
    picked.courseId === courseId &&
    picked.urlProductId === urlProductId
      ? picked.productId
      : 0;
  /** 우선순위: 직접 고른 값(주소가 그대로일 때만) → 주소의 productId → (주소에 강의가 없을 때만) 기본 상품. */
  const productId =
    pickedHere ||
    urlProductId ||
    (hasParamCourse ? 0 : (defaultOffer?.productId ?? 0));
  const setProductId = (next: number) =>
    setPicked({ courseId, productId: next, urlProductId });
  /** 지금 화면의 선택 키. 늦게 온 응답이 다른 강좌·상품 화면을 덮지 못하게 응답 때 대조한다(AC-29d). */
  const selectionKey = `${courseId}:${productId}`;
  const selectionRef = useRef(selectionKey);
  selectionRef.current = selectionKey;
  // 주문은 만든 선택 키와 묶어 둔다. 주소의 선택이 바뀌면 옛 주문은 저절로 없는 것이 된다.
  const [orderState, setOrderState] = useState<{
    key: string;
    order: CourseOrderCreateResult;
  } | null>(null);
  const order =
    orderState && orderState.key === selectionKey ? orderState.order : null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  /** 상품 조회를 사람이 다시 시작한 횟수. 올라가면 아래 조회가 다시 돈다. */
  const [loadTry, setLoadTry] = useState(0);
  const [agreed, setAgreed] = useState(true);
  const [payMethod, setPayMethod] = useState<string>(PAY_METHODS[0]);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<CouponState>({ kind: 'none' });
  const [couponCode, setCouponCode] = useState('');
  const [reissueNote, setReissueNote] = useState('');
  const [freeRetry, setFreeRetry] = useState(false);
  const [freeNote, setFreeNote] = useState('');
  const redeemTimedOutRef = useRef(false);

  useEffect(() => {
    if (!Number.isInteger(courseId) || courseId <= 0) return;
    let active = true;
    // 강의가 바뀌면 앞 강의의 상품 목록을 비워, 상품 이름·금액이 남의 강의 값으로 그려지지 않게 한다.
    setProducts([]);
    // 새 조회를 시작하면 앞 조회의 실패 표시를 지운다(실패 → 다른 강의 성공일 때 '불러오지 못했어요'가 남지 않게).
    setLoadFailed(false);
    setError('');
    void courseRepository
      .getCourseProducts(courseId)
      .then((items) => active && setProducts(items))
      .catch(() => {
        if (!active) return;
        setLoadFailed(true);
        setError(
          '상품 정보를 불러오지 못했어요. 결제되지 않았어요. 잠시 뒤 다시 결제해 주세요.'
        );
      });
    return () => {
      active = false;
    };
  }, [courseId, loadTry]);

  // 고른 상품이 이 강의에 없거나(주소의 productId 가 다른 강의 것) 비어 있으면 이 강의의 대표 상품으로 맞춘다.
  useEffect(() => {
    if (products.length === 0) return;
    if (products.some((item) => item.productId === productId)) return;
    const fallback = products.find((item) => item.best) ?? products[0];
    if (fallback)
      setPicked({ courseId, productId: fallback.productId, urlProductId });
  }, [products, productId, courseId, urlProductId]);

  // 선택(강좌·상품)이 바뀌면 앞 선택의 진행 표시를 끈다. 앞 요청의 늦은 응답은 위에서 버려진다.
  useEffect(() => {
    setBusy(false);
  }, [selectionKey]);

  const selected = products.find((item) => item.productId === productId);
  useEffect(() => {
    if (selected) trackViewItem('checkout', selected);
  }, [selected]);

  const createOrder = async () => {
    // 결제할 수 없는 빌드에서는 주문 요청부터 내지 않는다.
    if (!productId || !isPaymentOpen()) return null;
    const startedKey = selectionKey;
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
        // 요청 중에 다른 선택으로 옮겼으면 정가 재주문도, 코드 오류 표시도 하지 않는다.
        if (selectionRef.current !== startedKey) return null;
        // 시안 E-CHK-4: 쓸 수 없는 코드는 결제를 막지 않고 정가로 다시 주문한다.
        setCodeProblem(
          '이 코드는 쓸 수 없어요. 결제는 정가로 이어갈 수 있어요'
        );
        created = await courseRepository.createCourseOrder({
          courseId,
          productId,
        });
      }
      // 요청 중에 다른 강좌·상품으로 옮겼으면 이 응답은 버린다(결제창도 열지 않는다).
      if (selectionRef.current !== startedKey) return null;
      // AC-29d: 화면에 보인 금액·통화와 주문이 돌려준 값이 다르면 결제창을 열지 않고 상품을 다시 불러온다.
      const shownAmount = selected?.price ?? 0;
      if (created.amount !== shownAmount || created.currency !== 'KRW') {
        setLoadFailed(false);
        setError('금액이 바뀌었어요. 다시 확인하고 결제해 주세요.');
        void courseRepository
          .getCourseProducts(courseId)
          .then((items) => {
            if (selectionRef.current === startedKey) setProducts(items);
          })
          .catch(() => undefined);
        return null;
      }
      setOrderState({ key: startedKey, order: created });
      trackBeginCheckout(created.orderId, {
        productId,
        price: created.amount,
        planType: created.planType,
      });
      return created;
    } catch (caught) {
      // 실패 응답도 늦게 오면 현재 선택과 무관하다: 오류 표시·로그인 이동을 하지 않는다.
      if (selectionRef.current !== startedKey) return null;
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
      // 다른 선택의 진행 표시를 이 늦은 응답이 끄지 않게 한다(선택이 바뀔 때는 아래 effect 가 끈다).
      if (selectionRef.current === startedKey) setBusy(false);
    }
  };

  const pay = async (target: CourseOrderCreateResult | null = order) => {
    if (!target) return;
    const order = target;
    const payKey = selectionRef.current;
    const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ?? '';
    if (!isPaymentOpen() || !window.TossPayments) {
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
      if (selectionRef.current !== payKey) return;
      setError(
        '결제창을 열지 못했어요. 결제되지 않았습니다. 잠시 뒤 다시 시도해 주세요.'
      );
    }
  };

  const validCourse = Number.isInteger(courseId) && courseId > 0;
  const amount = order?.amount ?? selected?.price ?? 0;
  const planType = order?.planType ?? selected?.planType;
  const isEbook = planType === 'SELF_PACED';
  const free = isEbook && coupon.kind === 'ok';
  const here = `/checkout?courseId=${courseId}&productId=${productId}${friendCode ? `&ref=${encodeURIComponent(friendCode)}` : ''}`;
  /** 비회원이면 로그인 주소. 로그인하면 이 결제 화면(같은 상품)으로 돌아온다(M10·M95). */
  const loginHref =
    sessionStatus === 'unauthenticated' && validCourse
      ? `/login?redirect=${encodeURIComponent(here)}`
      : undefined;

  const failCoupon = (failure: CouponFailure) =>
    setCoupon({ kind: 'fail', failure });

  const applyCoupon = async (raw = couponInput) => {
    const code = formatCouponCode(raw);
    setCouponInput(code);
    setReissueNote('');
    if (!code) return;
    if (!authenticated) {
      // 로그인 전에는 서버에 묻지 않는다. 값은 기기에 30분 둬서 로그인 뒤에도 이어진다(AC-63e).
      try {
        window.sessionStorage.setItem(
          COUPON_STORAGE_KEY,
          JSON.stringify({ code, at: Date.now() })
        );
      } catch {
        /* 저장이 막히면 로그인 뒤 다시 입력한다 */
      }
      setCoupon({ kind: 'none' });
      return;
    }
    setCoupon({ kind: 'checking' });
    try {
      await ebookCouponRepository.check(code);
      setCouponCode(code);
      // 붙여 넣은 글의 띄어쓰기·소문자를 맞췄으면 그 사실을 알린다(시안 ce=paste).
      setCoupon({ kind: 'ok', normalized: raw.trim() !== code });
    } catch (caught) {
      failCoupon(couponFailureOf(caught));
    }
  };

  // 로그인 전에 적어 둔 쿠폰(30분)과 주소의 코드(c)를 칸에 채워 자동 적용한다. 주소에서는 지운다(AC-63e).
  const autoApplied = useRef(false);
  useEffect(() => {
    if (autoApplied.current || !authenticated) return;
    autoApplied.current = true;
    let code = params.get('c') ?? '';
    try {
      const saved = JSON.parse(
        window.sessionStorage.getItem(COUPON_STORAGE_KEY) ?? 'null'
      ) as { code: string; at: number } | null;
      if (!code && saved && Date.now() - saved.at < COUPON_KEEP_MS)
        code = saved.code;
      window.sessionStorage.removeItem(COUPON_STORAGE_KEY);
    } catch {
      /* 저장소를 못 읽으면 자동 적용만 건너뛴다 */
    }
    if (params.get('c')) {
      const next = new URLSearchParams(window.location.search);
      next.delete('c');
      window.history.replaceState(null, '', `?${next.toString()}`);
    }
    if (code) void applyCoupon(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 로그인 확인 때 한 번만
  }, [authenticated]);

  const requestReissue = async () => {
    try {
      await ebookCouponRepository.requestReissue();
      setReissueNote('새 쿠폰을 요청했어요 · 같은 메일 주소로 보내 드려요');
    } catch {
      setReissueNote(
        '다시 받기 요청을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요.'
      );
    }
  };

  /** 쿠폰으로 0원 담기: 결제사를 부르지 않고 이용권을 열고 완료 화면으로 간다(M96). */
  const redeemFree = async () => {
    const redeemKey = selectionRef.current;
    const controller = new AbortController();
    let timedOut = false;
    setBusy(true);
    setError('');
    setFreeNote('');
    // 시안 ce=timeout: 10초가 넘도록 끝나지 않으면 요청을 끊고 '다시 받기'를 보인다. 끊은 요청은 다시 오지 않아 두 번 보내지지 않는다.
    const slowTimer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, FREE_TIMEOUT_MS);
    try {
      await ebookCouponRepository.redeem(
        courseId,
        couponCode,
        controller.signal
      );
      router.push('/pay-done?type=ebook&free=1');
    } catch (caught) {
      if (selectionRef.current !== redeemKey) return;
      if (timedOut) {
        redeemTimedOutRef.current = true;
        setFreeRetry(true);
        setFreeNote(FREE_NOTE_TIMEOUT);
        return;
      }
      const failure = couponFailureOf(caught);
      if (failure === 'USED' && redeemTimedOutRef.current) {
        // 끊은 요청이 서버에서는 끝났을 수 있다. 서재에 책이 실제로 있을 때만 완료로 보낸다.
        const books = await slice3Repository.library().catch(() => []);
        if (books.length > 0) {
          router.push('/pay-done?type=ebook&free=1');
          return;
        }
      }
      // 서재에 책이 없으면 이 쿠폰으로 담기지 않은 것이라 아래에서 '이미 쓴 쿠폰이에요'로 알린다.
      if (failure === 'SAVE_FAILED') {
        setFreeRetry(true);
        setFreeNote(FREE_NOTE_SAVE);
      } else {
        setFreeNote('');
        // 그 사이 쿠폰이 쓸 수 없게 됐으면 정가 결제로 돌아간다(막다른 길 없음, AC-63g).
        failCoupon(failure);
      }
    } finally {
      window.clearTimeout(slowTimer);
      if (selectionRef.current === redeemKey) setBusy(false);
    }
  };

  return (
    <Slice3Page
      // 시안 checkout.html `.cw h1` 은 폰에서도 28px 이다(공용 제목의 폰 22px 를 이 화면만 올린다).
      hero={
        <Slice3Header
          title="결제"
          titleClassName="max-shell:text-odok-ptitle"
        />
      }
      width="narrow"
      asideRatio="aside-340"
      aside={
        <CheckoutSummary
          amount={amount}
          busy={busy}
          disabled={
            !online || (order ? false : !productId || !validCourse || !selected)
          }
          digital={planType === 'SELF_PACED'}
          agreed={agreed}
          retry={Boolean(failCode)}
          loading={
            !order &&
            !selected &&
            // 상품 주소가 없을 때는 판매 상품을 찾는 동안도 '불러오는 중'이다(0원·결제하기 0원으로 보이지 않게).
            ((validCourse && Boolean(productId)) ||
              (!validCourse && !offersReady))
          }
          free={free}
          freeRetry={freeRetry}
          freeNote={freeNote}
          couponPending={Boolean(couponInput.trim())}
          loginHref={loginHref}
          onAgreeChange={setAgreed}
          onSubmit={() =>
            free
              ? void redeemFree()
              : void (order
                  ? pay(order)
                  : createOrder().then((made) => pay(made)))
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
        className="flex min-w-0 flex-col gap-5"
      >
        {!validCourse && !offersReady ? (
          <Slice3Status
            title="상품을 불러오는 중이에요"
            description="잠시만 기다려 주세요."
          />
        ) : !validCourse ? (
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
            {!order && products.length > 1 && (
              <CheckoutProductChoice
                products={products}
                productId={productId}
                onChange={setProductId}
              />
            )}
            {!order && isEbook && (
              <CheckoutCouponBox
                value={couponInput}
                state={coupon}
                reissueNote={reissueNote}
                loginHref={loginHref}
                onChange={(next) => {
                  setCouponInput(next);
                  if (coupon.kind !== 'none') setCoupon({ kind: 'none' });
                }}
                onApply={() => void applyCoupon()}
                onReissue={() => void requestReissue()}
              />
            )}
            {!order && planType === 'MANAGED' && <CheckoutCouponPolicy />}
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
                action={
                  loadFailed ? (
                    <Button
                      type="button"
                      variant="outlined"
                      size="small"
                      data-testid="checkout-load-retry"
                      onClick={() => setLoadTry((count) => count + 1)}
                    >
                      다시 불러오기
                    </Button>
                  ) : undefined
                }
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
            {!free && (
              <CheckoutPayMethods
                value={payMethod}
                onChange={setPayMethod}
              />
            )}
          </>
        )}
      </section>
    </Slice3Page>
  );
};
