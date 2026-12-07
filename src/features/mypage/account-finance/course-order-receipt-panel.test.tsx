import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CourseOrderReceiptPanel } from './course-order-receipt-panel';
import type { CourseOrderReceipt } from './schema';

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  refetch: vi.fn(),
  useReceipts: vi.fn(),
  open: vi.fn(),
}));

vi.mock('./use-course-order-receipts', () => ({
  useCourseOrderReceipts: mocks.useReceipts,
}));

vi.mock('@/features/inquiry/hooks/use-inquiry-form', () => ({
  useCreateInquiry: () => ({ mutate: mocks.mutate, isPending: false }),
}));

const receipt = (overrides: Partial<CourseOrderReceipt> = {}) => ({
  orderId: 41,
  courseId: 58,
  productId: 7,
  amount: 129000,
  currency: 'KRW',
  status: 'PAID' as const,
  orderedAt: '2026-11-29T09:00:00',
  paidAt: '2026-11-29T09:01:02',
  paymentMethod: '간편결제',
  courseTitle: '58일 오독공 프로그램',
  productKind: 'PROGRAM_58_DAY' as const,
  refundPolicy: {
    complete: false,
    status: 'PENDING_CONFIG_AFTER_PREWORK',
    terms: [
      '사전과제 통과 전에는 전액 환불을 요청할 수 있습니다.',
      '사전과제 통과 후의 구체 환불 조건은 아직 확정되지 않았습니다.',
    ],
  },
  refundInquiry: {
    channel: 'KAKAO' as const,
    endpoint: 'https://pf.kakao.com/_LMcpn' as const,
    targetTeacherId: null,
    orderId: 41,
    requiresConfirmation: true,
  },
  ...overrides,
});

describe('S13 계정 및 결제 주문 영수증', () => {
  beforeEach(() => {
    mocks.mutate.mockReset();
    mocks.refetch.mockReset();
    mocks.useReceipts.mockReset();
    mocks.open.mockReset();
    vi.stubGlobal('open', mocks.open);
  });

  it('T-AF-1 실제 금액·통화·상태·결제 필드와 환불 전문을 표시한다', () => {
    mocks.useReceipts.mockReturnValue({
      data: [receipt()],
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });

    render(<CourseOrderReceiptPanel />);

    expect(screen.getByText('KRW 129,000')).toBeVisible();
    expect(screen.getByText('결제 완료')).toBeVisible();
    expect(screen.getByText('2026-11-29T09:01:02')).toBeVisible();
    expect(screen.getByText('간편결제')).toBeVisible();
    expect(screen.getByText(/확정 여부: 미확정/)).toBeVisible();
    expect(
      screen.getByText(/정책 상태: 사전과제 통과 후 환불 조건 미확정/)
    ).toBeVisible();
    expect(screen.queryByText('PENDING_CONFIG_AFTER_PREWORK')).toBeNull();
    expect(
      screen.getByText(
        '사전과제 통과 후의 구체 환불 조건은 아직 확정되지 않았습니다.'
      )
    ).toBeVisible();
  });

  it('T-AF-2 nullable 결제 값에 카드나 날짜 기본값을 만들지 않는다', () => {
    mocks.useReceipts.mockReturnValue({
      data: [receipt({ paidAt: null, paymentMethod: null })],
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });

    render(<CourseOrderReceiptPanel />);

    expect(screen.queryByText('결제 시각')).toBeNull();
    expect(screen.queryByText('결제 수단')).toBeNull();
    expect(screen.queryByText('카드')).toBeNull();
  });

  it('T-AF-3 주문 0건을 오류가 아닌 빈 상태로 표시한다', () => {
    mocks.useReceipts.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });

    render(<CourseOrderReceiptPanel />);

    expect(screen.getByText('주문 내역이 없습니다.')).toBeVisible();
  });

  it('T-AF-4 조회 실패 뒤 재시도 버튼이 refetch를 호출한다', () => {
    mocks.useReceipts.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: mocks.refetch,
    });

    render(<CourseOrderReceiptPanel />);
    fireEvent.click(screen.getByRole('button', { name: '주문 다시 불러오기' }));

    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it('T-AF-5 KAKAO 문의는 확인 전 채널을 열지 않는다', async () => {
    mocks.useReceipts.mockReturnValue({
      data: [receipt()],
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });

    render(<CourseOrderReceiptPanel />);
    fireEvent.click(screen.getByRole('button', { name: '카카오 문의 열기' }));

    expect(mocks.mutate).not.toHaveBeenCalled();
    expect(mocks.open).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: '카카오 열기' }));

    await waitFor(() =>
      expect(mocks.open).toHaveBeenCalledWith(
        'https://pf.kakao.com/_LMcpn',
        '_blank',
        'noopener,noreferrer'
      )
    );
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it('T-AF-6 IN_APP_TEACHER만 기존 문의 mutation을 호출한다', () => {
    mocks.useReceipts.mockReturnValue({
      data: [
        receipt({
          refundInquiry: {
            channel: 'IN_APP_TEACHER',
            endpoint: 'https://pf.kakao.com/_LMcpn',
            targetTeacherId: 3,
            orderId: 41,
            requiresConfirmation: false,
          },
        }),
      ],
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });

    render(<CourseOrderReceiptPanel />);
    fireEvent.click(screen.getByRole('button', { name: '환불 문의 접수' }));

    expect(mocks.mutate).toHaveBeenCalledTimes(1);
    expect(mocks.open).not.toHaveBeenCalled();
  });

  it('T-AF-7 다른 상품의 빈 terms와 사람 말 상태를 그대로 보여준다', () => {
    mocks.useReceipts.mockReturnValue({
      data: [
        receipt({
          productKind: 'PREMIUM_1ON1',
          refundPolicy: {
            complete: false,
            status: 'NOT_APP_PAYMENT_PRODUCT',
            terms: [],
          },
        }),
      ],
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });

    render(<CourseOrderReceiptPanel />);

    expect(screen.getByText(/정책 상태: 앱 결제 상품 아님/)).toBeVisible();
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('T-AF-8 주문이 여럿이면 가장 최근 하나만 펴 두고 나머지는 "더 보기" 로 접는다(시안 day.me 결제·영수증)', () => {
    mocks.useReceipts.mockReturnValue({
      data: [
        receipt({ orderId: 41, courseTitle: '58일 오독공 프로그램' }),
        receipt({ orderId: 40, courseTitle: '오독공 전자책' }),
        receipt({ orderId: 39, courseTitle: '레벨 테스트' }),
      ],
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });

    render(<CourseOrderReceiptPanel />);

    expect(screen.getByText('58일 오독공 프로그램')).toBeVisible();
    expect(screen.queryByText('오독공 전자책')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: '이전 주문 2건 더 보기' })
    );
    expect(screen.getByText('오독공 전자책')).toBeVisible();
    expect(screen.getByText('레벨 테스트')).toBeVisible();
    expect(screen.queryByTestId('receipt-show-all')).toBeNull();
  });
});
