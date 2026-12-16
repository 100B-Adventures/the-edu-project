'use client';

import { useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { solutionNoteRepository } from '@/entities/solution-note';
import type { ReviewCard } from '@/entities/wrong-answer';
import { Button, Dialog } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';

import { STUCK_REASON_LABEL } from '../review-labels';

type ReviewPreviewDialogProps = {
  card: ReviewCard | null;
  onClose: () => void;
};

/** '내일 풀 때' → '다음 회독은 내일이에요. 미리 풀어도 돼요.'(받침 유무로 이에요/예요). */
const nextReviewText = (label: string) => {
  const when = label.replace(/\s*풀 때$/, '').trim();
  const code = when.charCodeAt(when.length - 1);
  const hasFinal =
    code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
  return `다음 회독은 ${when}${hasFinal ? '이에요' : '예요'}. 미리 풀어도 돼요.`;
};

/** 시안 review.html `#pv` 미리보기 시트: 해설 없이 다시 풀기 · 예전 풀이 보기 */
export const ReviewPreviewDialog = ({
  card,
  onClose,
}: ReviewPreviewDialogProps) => {
  const router = useRouter();
  const [noHistory, setNoHistory] = useState(false);
  // 시안 review.html:242 '예전 풀이 보기' = 같은 창에서 "내 예전 풀이 N장을 열었어요" 와 함께 예전 풀이가 열린다(A113).
  const [past, setPast] = useState<
    Awaited<ReturnType<typeof solutionNoteRepository.getHistory>>['items']
  >([]);

  const handleClose = () => {
    setNoHistory(false);
    setPast([]);
    onClose();
  };

  const handleBlank = () => {
    if (!card) return;
    router.push(PRIVATE.DASHBOARD.STUDENT_REVIEW_BLANK(card.wrongAnswerId));
  };

  const handleHistory = async () => {
    if (!card?.challengeId) {
      setNoHistory(true);
      return;
    }
    try {
      const history = await solutionNoteRepository.getHistory(card.challengeId);
      if (history.items.length === 0) {
        setNoHistory(true);
        return;
      }
      setNoHistory(false);
      setPast(history.items);
    } catch {
      setNoHistory(true);
    }
  };

  return (
    <Dialog
      isOpen={card !== null}
      onOpenChange={(open) => !open && handleClose()}
    >
      <Dialog.Content className="max-w-dialog-sm p-card-pad gap-4">
        <Dialog.Header>
          <Dialog.Title>{card?.title ?? '문제'}</Dialog.Title>
          <Dialog.Description className="text-text-sub1 font-body2-normal">
            {card?.reasons
              .map((code) => STUCK_REASON_LABEL[code] ?? code)
              .join(' · ')}
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Body className="gap-3">
          {card?.thumbUrl && (
            <span className="bg-gray-1 rounded-card relative block h-48 w-full overflow-hidden">
              <Image
                src={card.thumbUrl}
                alt="내 마지막 풀이"
                fill
                unoptimized
                className="object-top-left object-cover"
              />
            </span>
          )}
          {card && card.dueBadge.kind !== 'DUE_NOW' && (
            // 시안 review.html:300 #pvW: 지금 풀 때가 아닌 문제를 열면 다음 회독 날짜를 알려 준다.
            <p
              data-testid="review-preview-next"
              className="font-body2-normal text-text-sub1"
            >
              {nextReviewText(card.dueBadge.label)}
            </p>
          )}
          {past.length > 0 && (
            <div
              data-testid="review-past-solutions"
              className="flex flex-col gap-2"
            >
              <p
                role="status"
                className="font-body2-heading text-text-main"
              >
                내 예전 풀이 {past.length}장을 열었어요
              </p>
              <ul className="flex gap-2 overflow-x-auto">
                {past.map((item) => (
                  <li key={item.solutionNoteId}>
                    <Link
                      href={PRIVATE.DASHBOARD.SOLUTION_NOTE(
                        item.solutionNoteId
                      )}
                      data-testid="review-past-item"
                      className="border-line-line1 bg-gray-1 rounded-card relative block h-24 w-32 overflow-hidden border"
                    >
                      {item.thumbUrl && (
                        <Image
                          src={item.thumbUrl}
                          alt="예전 풀이"
                          fill
                          unoptimized
                          className="object-top-left object-cover"
                        />
                      )}
                      <span className="font-caption-heading absolute right-0 bottom-0 left-0 bg-white/90 px-2">
                        {item.submittedAt
                          ? item.submittedAt.slice(5, 10).replace('-', '/')
                          : '예전 풀이'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {noHistory && (
            <p className="font-body2-normal text-text-sub1">
              예전 풀이가 없어요.
            </p>
          )}
        </Dialog.Body>
        <Dialog.Footer className="flex-col">
          <Button
            size="large"
            onClick={handleBlank}
            data-testid="review-preview-blank"
          >
            해설 없이 다시 풀기
          </Button>
          <Button
            variant="outlined"
            size="large"
            onClick={() => void handleHistory()}
            data-testid="review-preview-history"
          >
            예전 풀이 보기
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
};
