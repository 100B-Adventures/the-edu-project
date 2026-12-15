'use client';

import Link from 'next/link';

import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants/route';

const CARD =
  'rounded-odok-panel border-line-line1 p-card-pad gap-content-gap flex flex-col border bg-white';
const LINK =
  'font-label-heading text-orange-11 min-h-touch-min inline-flex items-center';

/**
 * 오른쪽 칸 카드(시안 today.html #side, FDD v3.0.9 TD12). 학생 유형으로 한 장이 정해진다.
 * 58일 = 일차 카드(TodayProgramCard)와 이번 주 공부 카드, 1:1 = 다음 수업 카드, 무료 = 이번 주 공부 카드(D7-03: 유료에도 보인다). 그리고 58일 레벨 테스트 입구.
 * 일차·남은 시간 같은 값은 N13 이 오면 채운다. 그 전에는 도착 화면으로 가는 입구만 둔다.
 */
export const TodaySideCards = ({
  onChangeGoal,
  done = 0,
  total = 0,
}: {
  onChangeGoal: () => void;
  /** 이번 주 할 일 완료·전체 개수(시안 v3.1.9 "이번 주 공부" 막대). */
  done?: number;
  total?: number;
}) => {
  const trackQuery = useShellTrackQuery(true);
  const track = trackQuery.data?.track;
  const roomId = trackQuery.data?.primaryStudyRoomId ?? null;

  return (
    <div
      className="gap-block-gap flex flex-col"
      data-testid="today-side-cards"
    >
      {track === 'ONE' && roomId !== null && (
        <Link
          href={PRIVATE.ROOM.LESSON(roomId)}
          data-testid="today-next-lesson-link"
          className={CARD}
        >
          <b className="font-body1-heading text-text-main">다음 수업</b>
          <span className="font-caption-normal text-gray-9">
            1:1 수업노트를 열어요
          </span>
        </Link>
      )}
      {/* 시안 today.html:278~282 drawSide: 58일=일차 카드, 1:1=다음 수업, 그 밖(무료)만 '이번 주 공부'. 58일 학생에게는 두지 않는다. */}
      {track === 'FREE' && (
        <div
          className={CARD}
          data-testid="week-study-card"
        >
          <div className="gap-content-gap flex items-baseline">
            <b className="font-body1-heading text-text-main">이번 주 공부</b>
            <small className="font-caption-normal text-gray-9">
              일요일까지
            </small>
          </div>
          <div
            role="progressbar"
            aria-label="이번 주 공부 진행"
            aria-valuemin={0}
            aria-valuemax={Math.max(total, 1)}
            aria-valuenow={Math.min(done, Math.max(total, 1))}
            className="bg-gray-3 h-2 overflow-hidden rounded-full"
          >
            <i
              className="bg-orange-9 block h-full rounded-full"
              style={{
                width: `${total > 0 ? Math.round((done / total) * 100) : 0}%`,
              }}
            />
          </div>
          <span className="font-caption-normal text-gray-9">
            {total > 0
              ? `이번 주 할 일 ${total}개 중 ${done}개`
              : '이번 주 할 일을 아직 안 정했어요'}
          </span>
          <Button
            variant="secondary"
            size="compact"
            onClick={onChangeGoal}
          >
            계획 바꾸기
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
