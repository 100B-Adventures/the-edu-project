import Link from 'next/link';

import type { Notice } from '@/entities/shell/types';
import { monthDayLabel } from '@/features/app-shell/model/format';

type OfficeNoticeCardProps = {
  studyRoomId: number;
  notice: Notice;
};

/**
 * 교무실 오른쪽 칸의 두 번째 카드 "공지"(시안 t-room.html:90). 가장 위 공지 한 건만 보이고, 누르면 공지 탭으로 간다.
 * 0건이면 부모가 이 카드를 그리지 않는다.
 */
export const OfficeNoticeCard = ({
  studyRoomId,
  notice,
}: OfficeNoticeCardProps) => (
  <section
    aria-label="공지"
    data-testid="office-notice-card"
    className="border-line-line1 rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
  >
    <h3 className="font-headline2-heading text-text-main">공지</h3>
    <Link
      href={`/study-rooms/${studyRoomId}/notice`}
      className="block min-w-0 break-words"
    >
      <b className="font-body2-heading text-text-main block">{notice.title}</b>
      <small className="font-caption-normal text-gray-9">
        {[
          monthDayLabel(notice.regDate),
          notice.authorName ? `${notice.authorName} 선생님` : '',
        ]
          .filter(Boolean)
          .join(' · ')}
      </small>
    </Link>
  </section>
);
