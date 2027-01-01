import { getCourseOrderReceiptQuietly } from '@/features/mypage/account-finance/api';
import { trackPurchase } from '@/shared/lib/analytics/funnel';

/**
 * 결제 승인 응답에는 금액이 없어, 서버 주문 내역에서 그 주문의 상태와 금액을 읽어 보낸다.
 * 못 읽으면 보내지 않는다(화면은 그대로). 새로고침하면 다시 읽는다.
 */
export const reportPurchase = async (orderId: number) => {
  try {
    const order = await getCourseOrderReceiptQuietly(orderId);
    if (order?.status !== 'PAID' || order.productId === null) return;
    trackPurchase(order.orderId, {
      productId: order.productId,
      price: order.amount,
    });
  } catch {}
};
