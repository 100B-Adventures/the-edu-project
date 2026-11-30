'use client';

import type { ChallengeInvitePreview } from '@/entities/social';
import { Button } from '@/shared/components/ui/button';

type InviteContextBannerProps = {
  invitePreview: ChallengeInvitePreview;
  isOpen: boolean;
  isResultUnlocked: boolean;
  onToggle: () => void;
};

/** 친구가 보낸 도전 맥락 띠. 기존 풀이 화면과 편집 셸 풀이 화면이 같이 쓴다. */
export const InviteContextBanner = ({
  invitePreview,
  isOpen: isInviteContextOpen,
  isResultUnlocked: isInviteResultUnlocked,
  onToggle,
}: InviteContextBannerProps) => (
  <section className="border-orange-7 bg-orange-1 mb-5 rounded-r-xl border-l-4 px-4 py-3">
    <Button
      variant="unstyled"
      type="button"
      onClick={() => onToggle()}
      aria-expanded={isInviteContextOpen}
      className="flex w-full items-center gap-3 text-left"
    >
      <span className="text-orange-10 flex size-9 shrink-0 items-center justify-center rounded-full bg-white font-bold">
        {(invitePreview.inviterName ?? '친구').slice(0, 1)}
      </span>
      <span className="min-w-0 flex-1">
        <strong className="text-text-main block text-sm">
          {invitePreview.inviterName ?? '친구'}님이 보낸 도전
        </strong>
        <span className="text-text-sub1 block truncate text-xs">
          {invitePreview.opponentSolvedAt
            ? `상대는 ${new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(invitePreview.opponentSolvedAt))}에 풀었어요`
            : '상대가 푸는 중이에요'}
        </span>
      </span>
      <span className="text-orange-10 text-xs font-bold">
        {isInviteContextOpen
          ? '도전 기록 접기'
          : isInviteResultUnlocked
            ? '결과가 열렸습니다'
            : '도전 기록 보기'}
      </span>
    </Button>
    {isInviteContextOpen && (
      <div className="border-orange-3 mt-3 grid gap-2 border-t pt-3 text-xs sm:grid-cols-3">
        <span className="text-text-sub1">
          보낸 시각
          <br />
          <b className="text-text-main">
            {invitePreview.sentAt
              ? new Intl.DateTimeFormat('ko-KR', {
                  month: 'numeric',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(new Date(invitePreview.sentAt))
              : '기록 없음'}
          </b>
        </span>
        <span className="text-text-sub1">
          상대 제출
          <br />
          <b className="text-text-main">
            {invitePreview.opponentSolvedAt ? '제출 완료' : '푸는 중'}
          </b>
        </span>
        <span className="text-text-sub1">
          잠긴 기록
          <br />
          <b className="text-text-main">{invitePreview.lockedFieldCount}개</b>
        </span>
        {invitePreview.lockReason && (
          <p className="text-text-sub1 sm:col-span-3">
            {invitePreview.lockReason}
          </p>
        )}
      </div>
    )}
  </section>
);
