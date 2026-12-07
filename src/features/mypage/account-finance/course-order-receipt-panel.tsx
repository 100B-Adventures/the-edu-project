'use client';

import { useState } from 'react';

import type { InquiryPayload } from '@/entities/inquiry';
import { useCreateInquiry } from '@/features/inquiry/hooks/use-inquiry-form';
import { ConfirmDialog } from '@/shared/components/dialog';
import { Button } from '@/shared/components/ui';

import type { CourseOrderReceipt } from './schema';
import { useCourseOrderReceipts } from './use-course-order-receipts';

const refundPolicyStatusLabel: Record<string, string> = {
  PENDING_CONFIG_AFTER_PREWORK: '사전과제 통과 후 환불 조건 미확정',
  NOT_APP_PAYMENT_PRODUCT: '앱 결제 상품 아님',
  UNKNOWN_PRODUCT: '상품 유형 확인 필요',
};

const refundInquiryPayload = (
  receipt: CourseOrderReceipt,
  targetTeacherId: number
): InquiryPayload => ({
  targetTeacherId,
  title: '주문 환불 문의',
  content: JSON.stringify({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: `주문 번호: ${receipt.refundInquiry.orderId}`,
          },
        ],
      },
    ],
  }),
  mediaIds: [],
});

/** 마이페이지는 가장 최근 주문 하나만 펴 두고 나머지는 "더 보기" 로 접는다(시안 day.me 결제·영수증 한 줄). */
const VISIBLE_RECEIPTS = 1;

/** 주문 상태를 영문 코드로 보이지 않게 한국어로(DD-21). */
const orderStatusLabel: Record<string, string> = {
  PENDING: '결제 대기',
  CONFIRMING: '결제 확인 중',
  PAID: '결제 완료',
  CANCELLED: '취소됨',
  FAILED: '결제 실패',
  EXPIRED: '기한 만료',
};

export const CourseOrderReceiptPanel = () => {
  const receipts = useCourseOrderReceipts();
  const inquiry = useCreateInquiry();
  const [confirmationReceipt, setConfirmationReceipt] =
    useState<CourseOrderReceipt | null>(null);
  const [inquiryError, setInquiryError] = useState('');
  const [showAllReceipts, setShowAllReceipts] = useState(false);

  const submitInquiry = (receipt: CourseOrderReceipt) => {
    const targetTeacherId = receipt.refundInquiry.targetTeacherId;
    if (targetTeacherId === null) {
      setInquiryError('문의 접수 대상을 확인할 수 없어요.');
      setConfirmationReceipt(null);
      return;
    }
    inquiry.mutate(refundInquiryPayload(receipt, targetTeacherId), {
      onError: () => setInquiryError('문의를 접수하지 못했어요.'),
      onSettled: () => setConfirmationReceipt(null),
    });
  };

  const performInquiryAction = (receipt: CourseOrderReceipt) => {
    setInquiryError('');
    if (receipt.refundInquiry.channel === 'KAKAO') {
      window.open(
        receipt.refundInquiry.endpoint,
        '_blank',
        'noopener,noreferrer'
      );
      setConfirmationReceipt(null);
      return;
    }
    submitInquiry(receipt);
  };

  const requestInquiry = (receipt: CourseOrderReceipt) => {
    if (receipt.refundInquiry.requiresConfirmation) {
      setConfirmationReceipt(receipt);
      return;
    }
    performInquiryAction(receipt);
  };

  if (receipts.isLoading) {
    return (
      <div
        className="bg-surface-skeleton-alt h-row-min rounded-row animate-pulse"
        aria-label="주문 영수증을 불러오는 중"
      />
    );
  }

  if (receipts.isError || !receipts.data) {
    return (
      <section className="border-system-warning bg-system-warning-alt rounded-row p-card-pad border">
        <p className="text-system-warning-text text-sm font-bold">
          주문 영수증을 불러오지 못했어요.
        </p>
        <Button
          variant="outlined"
          size="xsmall"
          className="mt-content-gap"
          onClick={() => void receipts.refetch()}
        >
          주문 다시 불러오기
        </Button>
      </section>
    );
  }

  if (receipts.data.length === 0) {
    return (
      <section className="border-gray-3 min-h-row-min border-t py-3">
        <b className="text-gray-12 block text-sm">결제·영수증</b>
        <small className="text-gray-8 text-ui-choice block">
          주문 내역이 없습니다.
        </small>
      </section>
    );
  }

  return (
    <section
      className="gap-block-gap flex flex-col"
      data-testid="course-order-receipt-panel"
    >
      <h2 className="text-gray-12 text-sm font-bold">결제·영수증</h2>
      {(showAllReceipts
        ? receipts.data
        : receipts.data.slice(0, VISIBLE_RECEIPTS)
      ).map((receipt) => (
        <article
          key={receipt.orderId}
          className="border-gray-3 rounded-card gap-content-gap p-card-pad flex flex-col border"
        >
          <header>
            <b className="text-gray-12 block text-sm">{receipt.courseTitle}</b>
            <span className="text-gray-8 text-ui-choice">
              주문 번호 {receipt.orderId}
            </span>
          </header>

          <dl className="text-ui-choice grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt>결제 금액</dt>
            <dd>{`${receipt.currency} ${receipt.amount.toLocaleString('ko-KR')}`}</dd>
            <dt>주문 상태</dt>
            <dd>{orderStatusLabel[receipt.status] ?? receipt.status}</dd>
            {receipt.paidAt !== null && (
              <>
                <dt>결제 시각</dt>
                <dd>{receipt.paidAt}</dd>
              </>
            )}
            {receipt.paymentMethod !== null && (
              <>
                <dt>결제 수단</dt>
                <dd>{receipt.paymentMethod}</dd>
              </>
            )}
          </dl>

          <div className="bg-gray-2 rounded-row p-content-gap">
            <p className="text-gray-12 text-sm font-bold">환불 정책</p>
            <p className="text-gray-8 text-ui-choice">
              확정 여부: {receipt.refundPolicy.complete ? '확정' : '미확정'}
            </p>
            <p className="text-gray-8 text-ui-choice">
              정책 상태:{' '}
              {refundPolicyStatusLabel[receipt.refundPolicy.status] ??
                receipt.refundPolicy.status}
            </p>
            <ul className="text-gray-8 text-ui-choice mt-inline-gap-xs list-disc pl-5">
              {receipt.refundPolicy.terms.map((term) => (
                <li key={term}>{term}</li>
              ))}
            </ul>
          </div>

          <div className="gap-content-gap flex flex-wrap items-center">
            <Button
              size="xsmall"
              variant="outlined"
              disabled={inquiry.isPending}
              onClick={() => requestInquiry(receipt)}
            >
              {receipt.refundInquiry.channel === 'KAKAO'
                ? '카카오 문의 열기'
                : '환불 문의 접수'}
            </Button>
          </div>
          {inquiryError && (
            <p
              className="text-system-warning-text text-ui-choice"
              role="alert"
            >
              {inquiryError}
            </p>
          )}
        </article>
      ))}

      {!showAllReceipts && receipts.data.length > VISIBLE_RECEIPTS && (
        <Button
          variant="outlined"
          size="small"
          data-testid="receipt-show-all"
          onClick={() => setShowAllReceipts(true)}
        >
          이전 주문 {receipts.data.length - VISIBLE_RECEIPTS}건 더 보기
        </Button>
      )}

      <ConfirmDialog
        open={confirmationReceipt !== null}
        dispatch={(action) => {
          if (action.type === 'CLOSE') setConfirmationReceipt(null);
        }}
        variant="confirm-cancel"
        title={
          confirmationReceipt?.refundInquiry.channel === 'KAKAO'
            ? '카카오 문의를 열까요?'
            : '환불 문의를 접수할까요?'
        }
        description="문의 채널만 열리며 결제 취소나 환불은 자동으로 실행되지 않습니다."
        confirmText={
          confirmationReceipt?.refundInquiry.channel === 'KAKAO'
            ? '카카오 열기'
            : '문의 접수'
        }
        cancelText="취소"
        pending={inquiry.isPending}
        onCancel={() => setConfirmationReceipt(null)}
        onConfirm={() => {
          if (confirmationReceipt) performInquiryAction(confirmationReceipt);
        }}
      />
    </section>
  );
};
