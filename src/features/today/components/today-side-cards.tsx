'use client';

import Link from 'next/link';

import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants/route';

const CARD =
  'rounded-section border-line-line1 p-card-pad gap-content-gap flex flex-col border bg-white';
const LINK =
  'font-label-heading text-orange-11 min-h-touch-min inline-flex items-center';

/**
 * 오른쪽 칸 카드(시안 today.html #side, FDD v3.0.9 TD12). 학생 유형으로 한 장이 정해진다.
 * 58일 = 진행 카드, 1:1 = 다음 수업 카드, 무료 = 내가 정한 목표 카드. 그리고 58일 레벨 테스트 입구.
 * 일차·남은 시간 같은 값은 N13 이 오면 채운다. 그 전에는 도착 화면으로 가는 입구만 둔다.
 */
export const TodaySideCards = ({ onChangeGoal }: { onChangeGoal: () => void }) => {
  const trackQuery = useShellTrackQuery(true);
  const track = trackQuery.data?.track;
  const roomId = trackQuery.data?.primaryStudyRoomId ?? null;

  return (
    <div
      className="gap-block-gap flex flex-col"
      data-testid="today-side-cards"
    >
      {track === 'PAID' && (
        <Link
          href="/dashboard/student/program"
          className={CARD}
        >
          <b className="font-body1-heading text-text-main">58일 진행</b>
          <span className="font-caption-normal text-gray-9">
            오늘 일차와 버퍼 쿠폰을 확인해요
          </span>
        </Link>
      )}
      {track === 'ONE' && roomId !== null && (
        <Link
          href={PRIVATE.ROOM.LESSON(roomId)}
          className={CARD}
        >
          <b className="font-body1-heading text-text-main">다음 수업</b>
          <span className="font-caption-normal text-gray-9">
            1:1 수업노트를 열어요
          </span>
        </Link>
      )}
      {track === 'FREE' && (
        <div className={CARD}>
          <b className="font-body1-heading text-text-main">내가 정한 목표</b>
          <span className="font-caption-normal text-gray-9">
            이번 주 목표는 연간 화면에서 정하고 고쳐요
          </span>
          <Button
            variant="secondary"
            size="compact"
            onClick={onChangeGoal}
          >
            목표 바꾸기
          </Button>
        </div>
      )}
      {track !== 'PAID' && (
        <Link
          href="/level"
          className={LINK}
        >
          58일 레벨 테스트
        </Link>
      )}
    </div>
  );
};
