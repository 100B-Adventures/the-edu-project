import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';

import { courseOrderReceiptListSchema } from './schema';

/** 측정용: 주문 한 건을 읽는다. 실패해도 화면에 오류를 띄우지 않는다. */
export const getCourseOrderReceiptQuietly = async (orderId: number) => {
  const response = await api.private.get('/common/course-orders', {
    suppressGlobalErrorToast: true,
  } as Parameters<typeof api.private.get>[1]);
  return unwrapEnvelope(response, courseOrderReceiptListSchema).find(
    (receipt) => receipt.orderId === orderId
  );
};

export const getCourseOrderReceipts = async () => {
  const response = await api.private.get('/common/course-orders');
  return unwrapEnvelope(response, courseOrderReceiptListSchema);
};
