import { api } from '@/shared/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getCourseOrderReceipts } from './api';
import { courseOrderReceiptSchema } from './schema';

vi.mock('@/shared/api', () => ({
  api: { private: { get: vi.fn() } },
}));

const get = vi.mocked(api.private.get);

describe('S13 주문 영수증 API 계약', () => {
  beforeEach(() => get.mockReset());

  it('T-AF-8 GET /common/course-orders envelope를 실제 nullable 값 그대로 해제한다', async () => {
    get.mockResolvedValue({
      status: 200,
      message: 'OK',
      data: [
        {
          orderId: 41,
          courseId: 58,
          productId: 7,
          amount: 129000,
          currency: 'KRW',
          status: 'PENDING',
          orderedAt: '2026-11-29T09:00:00',
          paidAt: null,
          paymentMethod: null,
          courseTitle: '58일 오독공 프로그램',
          productKind: 'PROGRAM_58_DAY',
          refundPolicy: {
            complete: false,
            status: 'PENDING_CONFIG_AFTER_PREWORK',
            terms: ['확정된 문구'],
          },
          refundInquiry: {
            channel: 'KAKAO',
            endpoint: 'https://pf.kakao.com/_LMcpn',
            targetTeacherId: null,
            orderId: 41,
            requiresConfirmation: true,
          },
        },
      ],
    });

    const result = await getCourseOrderReceipts();

    expect(get).toHaveBeenCalledWith('/common/course-orders');
    expect(result[0]).toMatchObject({ paidAt: null, paymentMethod: null });
  });

  it('T-AF-9 알 수 없는 주문 상태와 다른 문의 endpoint를 거부한다', () => {
    expect(() =>
      courseOrderReceiptSchema.parse({
        orderId: 1,
        courseId: 2,
        productId: null,
        amount: 1,
        currency: 'KRW',
        status: 'UNKNOWN',
        orderedAt: 'now',
        paidAt: null,
        paymentMethod: null,
        courseTitle: '강의',
        productKind: 'UNKNOWN',
        refundPolicy: { complete: false, status: 'PENDING', terms: [] },
        refundInquiry: {
          channel: 'KAKAO',
          endpoint: '/api/other',
          targetTeacherId: null,
          orderId: 1,
          requiresConfirmation: true,
        },
      })
    ).toThrow();
  });
});
