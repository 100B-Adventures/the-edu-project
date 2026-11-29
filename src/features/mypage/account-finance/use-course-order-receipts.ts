'use client';

import { useQuery } from '@tanstack/react-query';

import { getCourseOrderReceipts } from './api';

export const accountFinanceKeys = {
  all: ['mypage', 'account-finance'] as const,
  receipts: () => [...accountFinanceKeys.all, 'course-orders'] as const,
};

export const useCourseOrderReceipts = () =>
  useQuery({
    queryKey: accountFinanceKeys.receipts(),
    queryFn: getCourseOrderReceipts,
  });
