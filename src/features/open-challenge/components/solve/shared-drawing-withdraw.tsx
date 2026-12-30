'use client';

import { useState } from 'react';

import { Button } from '@/shared/components/ui';

import {
  useMyOpenChallengeDetailQuery,
  useWithdrawChallengeReviewMutation,
} from '../../hooks/use-open-challenge';
import { WithdrawSolutionDialog } from '../result/withdraw-solution-dialog';

/** 지금 공개 중인 내 손풀이(글 없이 올라간 후기). */
export const findSharedDrawing = <
  T extends { isActive: boolean; content: string | null },
>(
  reviews: T[] | undefined
): T | undefined =>
  reviews?.find((review) => review.isActive && !review.content);

/**
 * 내가 공개한 손풀이를 내린다(off-prototype-additions.md). 제출 뒤 바로 풀이노트로 가는 학생은 결과 화면의 내리기 단추를 못 만난다.
 * 손풀이 공유는 글 없이(content '') 올라가고, 한 문제에 공개 중인 풀이는 하나다(새로 올리면 앞의 것은 비공개).
 */
export const SharedDrawingWithdraw = ({
  challengeId,
}: {
  challengeId: string;
}) => {
  const { data } = useMyOpenChallengeDetailQuery(challengeId, {
    enabled: challengeId !== '',
  });
  const withdraw = useWithdrawChallengeReviewMutation(challengeId);
  const [isConfirming, setIsConfirming] = useState(false);
  const shared = findSharedDrawing(data?.reviews);

  // 내리기에 실패한 뒤 다시 읽어 공개 중인 것이 없으면, 다른 창에서 이미 내린 것이다.
  const message = withdraw.isSuccess
    ? '손풀이를 내렸어요.'
    : withdraw.isError
      ? shared
        ? '내리지 못했어요. 다시 눌러 주세요.'
        : '이미 내린 풀이예요.'
      : null;
  if (!shared && !message) return null;
  return (
    <>
      {shared && (
        <Button
          type="button"
          variant="outlined"
          size="compact"
          className="self-start"
          disabled={withdraw.isPending}
          onClick={() => setIsConfirming(true)}
        >
          {withdraw.isPending ? '내리는 중…' : '공개한 손풀이 내리기'}
        </Button>
      )}
      {message && !withdraw.isPending && (
        <p
          role="status"
          className="font-body2-normal text-gray-9"
        >
          {message}
        </p>
      )}
      <WithdrawSolutionDialog
        isOpen={isConfirming}
        isPending={withdraw.isPending}
        onClose={() => setIsConfirming(false)}
        onConfirm={() => {
          setIsConfirming(false);
          if (shared) withdraw.mutate(String(shared.reviewId));
        }}
      />
    </>
  );
};
