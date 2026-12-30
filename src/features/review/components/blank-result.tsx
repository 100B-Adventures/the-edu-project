import Link from 'next/link';

import type { BlankRetryResult } from '@/entities/wrong-answer';
import { Button, Dialog, showBottomToast } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';

const rewardText = (result: BlankRetryResult) => {
  if (result.reward.granted) return `+${result.reward.exp ?? 0} EXP`;
  return null;
};

// PRD AC-60l: 다음 회독 날짜 전(또는 같은 날 두 번째 이후)에 마치면 저장·기록만 되고 회차·EXP 는 그대로다.
const monthDay = (iso: string) => iso.slice(5, 10).replace('-', '/');

const progressText = (result: BlankRetryResult) => {
  if (result.reward.reason === 'NOT_DUE') return '풀이는 저장됐어요';
  return result.countedAsReview
    ? `백지에 다시 풀었어요 · 이 문제 ${result.reviewCount}회독`
    : '잊을 때쯤 N회독에 다시 나와요';
};

/** 시안 solve.html:885 `__stamp` 는 도장 창과 알림을 함께 띄운다. 이 함수가 알림 쪽이다. */
export const announceBlankResult = (result: BlankRetryResult) =>
  showBottomToast(
    [rewardText(result), progressText(result)].filter(Boolean).join(' · ')
  );

/**
 * 시안 solve.html `.stamp`: 풀던 화면을 옅게 덮고 가운데에 '내 풀이노트 등록' 도장 창을 띄운다.
 * 다음 갈 곳은 'N회독에서 보기' 하나라 바깥 누름·Esc 로는 닫지 않는다.
 */
export const BlankResultDialog = ({ result }: { result: BlankRetryResult }) => {
  const reward = rewardText(result);
  const beforeDue = result.reward.reason === 'NOT_DUE';
  return (
    <Dialog isOpen>
      <Dialog.Content
        data-testid="blank-result"
        aria-label="백지 결과"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className="max-w-90! items-center gap-3 px-8 py-7 text-center"
      >
        <span
          data-testid="blank-stamp"
          className="border-orange-9 text-orange-10 font-body2-heading flex size-33 -rotate-8 items-center justify-center rounded-full border-5 text-center leading-tight"
        >
          내 풀이노트
          <br />
          등록
        </span>
        <Dialog.Title className="font-headline2-heading text-text-main">
          내 풀이노트에 등록됐어요
          {result.graduated && ' · 졸업'}
        </Dialog.Title>
        <Dialog.Description className="font-body2-normal text-text-sub1">
          {progressText(result)}
        </Dialog.Description>
        {reward && (
          <p
            className="font-headline2-heading text-orange-10"
            data-testid="blank-reward"
          >
            {reward}
          </p>
        )}
        {beforeDue && result.nextReviewAt && (
          <p
            className="font-body2-heading text-text-main"
            data-testid="blank-next-review"
          >
            다음 회독은 {monthDay(result.nextReviewAt)} 부터 쳐요
          </p>
        )}
        {!beforeDue && result.nextReviewAt && !result.graduated && (
          <p className="font-body2-normal text-text-sub1">
            잊을 때쯤 N회독에 다시 나와요 · 다음 회독{' '}
            {monthDay(result.nextReviewAt)}
          </p>
        )}
        <Button
          asChild
          size="large"
        >
          <Link href={PRIVATE.DASHBOARD.STUDENT_REVIEW}>N회독에서 보기</Link>
        </Button>
      </Dialog.Content>
    </Dialog>
  );
};
