import { describe, expect, it, vi } from 'vitest';

import { repository as courseRepository } from './course.repository';

const mocks = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock('@/shared/api', () => ({
  api: { private: { post: mocks.post }, public: { get: vi.fn() } },
}));

describe('주문 생성 응답 계약', () => {
  it('T-ORDER-CREATE-1 백엔드 주문 응답(currency 포함)을 그대로 받아 결제로 넘긴다', async () => {
    mocks.post.mockResolvedValue({
      status: 200,
      message: '성공입니다.',
      data: {
        orderId: 4,
        orderKey: 'OD-01M8KR54KAYGVW9YEDA3GM72HJ',
        amount: 280000,
        currency: 'KRW',
        courseTitle: '오독공 58일',
        planType: 'MANAGED',
        pgProvider: 'TOSS',
      },
    });

    await expect(
      courseRepository.createCourseOrder({ courseId: 1002, productId: 7 })
    ).resolves.toMatchObject({
      orderId: 4,
      orderKey: 'OD-01M8KR54KAYGVW9YEDA3GM72HJ',
      amount: 280000,
      currency: 'KRW',
    });
  });
});
