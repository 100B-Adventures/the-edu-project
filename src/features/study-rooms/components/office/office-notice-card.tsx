import Link from 'next/link';

import type { Notice } from '@/entities/shell/types';
import { monthDayLabel } from '@/features/app-shell/model/format';
import { Button } from '@/shared/components/ui/button';
import { withTeacherTitle } from '@/shared/lib/teacher-title';

type OfficeNoticeStatus = 'loading' | 'error' | 'empty' | 'ready';

type OfficeNoticeCardProps = {
  studyRoomId: number;
  status: OfficeNoticeStatus;
  /** ready가 아니거나 공지가 없으면 null이다. */
  notice: Notice | null;
  onRetry: () => void;
  /** 빈 상태를 화면 정의서대로 제목 + 안내 두 줄로 쓴다. 없으면 한 줄 기본 문구. */
  emptyHint?: { title: string; hint: string };
  /** 카드 안 아래 단추(선생님 '공지 쓰기', 시안 t-room .room-card). */
  action?: React.ReactNode;
  /** 제목 줄 오른쪽 끝의 공지 수(선생님, 시안 t-room). */
  count?: number;
};

/**
 * 교무실 오른쪽 칸의 두 번째 카드 "공지"(시안 t-room.html:90). 가장 위 공지 한 건만 보이고, 누르면 공지 탭으로 간다.
 * 0건이면 카드는 남기고 "아직 공지가 없어요" 한 줄만 둔다(시안 E-ROOM-3).
 */
export const OfficeNoticeCard = ({
  studyRoomId,
  status,
  notice,
  onRetry,
  emptyHint,
  action,
  count,
}: OfficeNoticeCardProps) => (
  <section
    aria-label="공지"
    aria-busy={status === 'loading'}
    data-testid="office-notice-card"
    className="border-line-line1 office-card rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
  >
    <div className="flex items-baseline justify-between">
      <h3 className="font-headline2-heading text-text-main">공지</h3>
      {!!count && (
        <small className="font-caption-normal text-gray-9">{count}개</small>
      )}
    </div>
    {status === 'loading' && (
      <p className="font-body2-normal text-gray-9">불러오는 중이에요</p>
    )}
    {status === 'error' && (
      <div className="gap-content-gap flex flex-col items-start">
        <p className="font-body2-normal text-gray-9">
          공지를 불러오지 못했어요
        </p>
        <Button
          type="button"
          variant="outlined"
          size="compact"
          onClick={onRetry}
        >
          공지 다시 불러오기
        </Button>
      </div>
    )}
    {status === 'ready' && notice && (
      <Link
        href={`/study-rooms/${studyRoomId}/notice`}
        className="block min-w-0 break-words"
      >
        <b className="font-body2-heading text-text-main block">
          {notice.title}
        </b>
        {notice.body?.trim() && (
          <span
            data-testid="office-notice-body"
            className="font-body2-normal text-gray-10 mt-1 line-clamp-1"
          >
            {notice.body}
          </span>
        )}
        <small className="font-caption-normal text-gray-9">
          {[
            monthDayLabel(notice.regDate),
            notice.authorName ? withTeacherTitle(notice.authorName) : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </small>
      </Link>
    )}
    {status === 'empty' && (
      <p
        data-testid="office-notice-empty"
        className="font-body2-normal text-gray-9"
      >
        {emptyHint ? (
          <>
            <b className="font-body2-heading text-text-main block">
              {emptyHint.title}
            </b>
            {emptyHint.hint}
          </>
        ) : (
          '아직 공지가 없어요'
        )}
      </p>
    )}
    {action}
  </section>
);
