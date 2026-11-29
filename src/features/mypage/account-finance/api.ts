import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';

import { courseOrderReceiptListSchema } from './schema';

export const getCourseOrderReceipts = async () => {
  const response = await api.private.get('/common/course-orders');
  return unwrapEnvelope(response, courseOrderReceiptListSchema);
};
