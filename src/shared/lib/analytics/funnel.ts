/*
 * 퍼널 측정 이벤트 한 곳 (2027-01-02). GA4 로만 보낸다(Meta·당근에는 보내지 않는다).
 * 서버가 성공이라고 답한 뒤에만 부른다. 이벤트에는 번호와 금액, 태그 규칙에 맞는 utm 만 싣는다.
 * 내부 방문(traffic_type)·토큰 주소·운영 밖 호스트는 GA4 태그를 싣는 자리(ga4.ts)에서 걸러진다.
 * 권장 이벤트 이름·매개변수: https://developers.google.com/analytics/devguides/collection/ga4/reference/events
 */
import { firstTouchParams } from './first-touch';
import { isImpersonationMarked } from './impersonation-mark';

type Once = { store: 'session' | 'device'; key: string };

const sendOnce = (
  { store, key }: Once,
  name: string,
  params: Record<string, unknown> = {}
) => {
  try {
    if (typeof window === 'undefined' || isImpersonationMarked()) return;
    const gtag = (window as { gtag?: (...args: unknown[]) => void }).gtag;
    if (typeof gtag !== 'function') return;
    const storageKey = `conv:${key}`;
    // 저장소가 막힌 브라우저에서는 그대로 보낸다(conversions.ts 와 같은 기준).
    let storage: Storage | null = null;
    try {
      storage =
        store === 'device' ? window.localStorage : window.sessionStorage;
      if (storage.getItem(storageKey)) return;
    } catch {}
    gtag('event', name, { ...params, ...firstTouchParams() });
    try {
      storage?.setItem(storageKey, '1');
    } catch {}
  } catch {
    /* 측정 실패는 화면을 멈추지 않는다 */
  }
};

export type FunnelProduct = {
  productId: number;
  price: number;
  planType?: string | null;
};

const ecommerce = ({ productId, price, planType }: FunnelProduct) => ({
  currency: 'KRW',
  value: price,
  items: [
    {
      item_id: String(productId),
      ...(planType ? { item_category: planType } : {}),
      price,
      quantity: 1,
    },
  ],
});

export const trackViewItem = (
  page: 'program' | 'checkout',
  product: FunnelProduct
) =>
  sendOnce(
    { store: 'session', key: `view_item:${page}:${product.productId}` },
    'view_item',
    ecommerce(product)
  );

/** 같은 주문(이어서 쓰는 주문)은 다시 세지 않는다. */
export const trackBeginCheckout = (orderId: number, product: FunnelProduct) =>
  sendOnce(
    { store: 'device', key: `begin_checkout:${orderId}` },
    'begin_checkout',
    ecommerce(product)
  );

/** 0원 주문은 구매로 세지 않는다. */
export const trackPurchase = (orderId: number, product: FunnelProduct) => {
  if (!(product.price > 0)) return;
  sendOnce({ store: 'device', key: `purchase:${orderId}` }, 'purchase', {
    transaction_id: String(orderId),
    ...ecommerce(product),
  });
};

/* 서버가 '처음'인지 알려 주지 않아 세션마다 한 번 보낸다. 그래서 이름에 first 를 붙이지 않는다. */
export const trackSolveSubmit = () =>
  sendOnce({ store: 'session', key: 'solve_submit' }, 'solve_submit');

/** 자동 저장이 여러 번 와도 세션에 한 번. */
export const trackConceptNoteSave = () =>
  sendOnce({ store: 'session', key: 'concept_note_save' }, 'concept_note_save');

export const trackReviewSubmit = (wrongAnswerId: number, reviewNo: number) =>
  sendOnce(
    { store: 'device', key: `review_submit:${wrongAnswerId}:${reviewNo}` },
    'review_submit',
    { review_no: reviewNo }
  );

export const trackLevelTestStart = (testId: number) =>
  sendOnce(
    { store: 'device', key: `level_test_start:${testId}` },
    'level_test_start'
  );

export const trackLevelTestSubmit = (testId: number) =>
  sendOnce(
    { store: 'device', key: `level_test_submit:${testId}` },
    'level_test_submit'
  );
