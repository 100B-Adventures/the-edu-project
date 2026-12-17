'use client';

import { Button } from '@/shared/components/ui';

import { useReviewImportListQuery } from '../hooks/use-review';

const DESTINATION_LABEL: Record<string, string> = {
  NEW: '새로 풀 문제',
  AGAIN: '다시 풀 문제',
};

const CHANNEL_LABEL: Record<string, string> = {
  PHOTO: '사진',
  TEXTBOOK: '교재',
  SOLVED_TODAY: '오늘 푼 문제',
};

/**
 * 내가 넣은 문제 목록(시안 review.html:267 imp-1-up-empty, PRD FR-62 E-UP-1).
 * 비어 있으면 "아직 넣은 문제가 없어요" 와 '교재에서'·'사진으로 가져오기' 두 길을 준다.
 */
export const ReviewImportList = ({
  onAddBook,
  onAddPhoto,
}: {
  onAddBook: () => void;
  onAddPhoto: () => void;
}) => {
  const list = useReviewImportListQuery();
  if (list.isPending) {
    return (
      <p
        role="status"
        className="font-body2-normal text-gray-9"
      >
        불러오는 중이에요
      </p>
    );
  }
  if (list.isError) {
    return (
      <div className="flex flex-col gap-3">
        <p
          role="alert"
          className="font-body2-normal text-system-warning"
        >
          목록을 못 불러왔어요.
        </p>
        <Button
          variant="outlined"
          onClick={() => void list.refetch()}
        >
          다시 불러오기
        </Button>
      </div>
    );
  }
  const items = list.data.items;
  if (items.length === 0) {
    return (
      <div
        data-testid="review-import-empty"
        className="flex flex-col gap-4"
      >
        <p className="font-body2-normal text-gray-9">아직 넣은 문제가 없어요</p>
        <div className="flex gap-2">
          <Button
            variant="outlined"
            className="flex-1"
            onClick={onAddBook}
          >
            교재에서
          </Button>
          <Button
            className="flex-1"
            onClick={onAddPhoto}
          >
            사진으로 가져오기
          </Button>
        </div>
      </div>
    );
  }
  return (
    <ul
      data-testid="review-import-items"
      className="flex max-h-96 flex-col overflow-y-auto"
    >
      {items.map((item) => (
        <li
          key={item.wrongAnswerId}
          className="border-line-line1 min-h-touch-min flex flex-col gap-0.5 border-t py-3 first:border-t-0"
        >
          <b className="font-body2-heading text-text-main text-break-safe">
            {item.title || CHANNEL_LABEL[item.importChannel] || '문제'}
          </b>
          <small className="font-caption-normal text-gray-9">
            {item.sources && item.sources.length > 0
              ? item.sources.join(' · ')
              : (CHANNEL_LABEL[item.importChannel] ?? '가져옴')}{' '}
            ·{' '}
            {DESTINATION_LABEL[item.destination ?? ''] ?? '다시 풀 문제'} ·{' '}
            {item.reviewCount}/{item.maxReviews}회독
          </small>
          {item.memo && (
            <small className="font-caption-normal text-text-sub1 text-break-safe">
              메모 · {item.memo}
            </small>
          )}
        </li>
      ))}
    </ul>
  );
};
