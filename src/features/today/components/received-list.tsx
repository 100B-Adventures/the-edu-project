'use client';

import Link from 'next/link';

import { type ShellMessage, messageText } from '@/entities/shell';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';
import { EmptyState } from '@/shared/components/ui/empty-state';
import { SectionTitle } from '@/shared/components/ui/page-title';
import { PRIVATE } from '@/shared/constants/route';

type ReceivedListProps = {
  items: ShellMessage[];
  /** 받아 오지 못했을 때(시안 E-TDY-1). 다시 부르는 함수가 있으면 "다시" 버튼을 준다. */
  isError?: boolean;
  onRetry?: () => void;
};

/** 보낸 날짜를 "11/28" 로. 서버가 준 문자열의 월·일만 쓴다. */
const shortDate = (regDate: string) => regDate.slice(5, 10).replace('-', '/');

/**
 * 선생님이 보낸 것(수치표 D-04·D-05). 가로 흐름 카드 칸이 최소 220px 이고 넘치면 가로로 밀어 넘긴다.
 * 카드는 1:1.05 비율, 모서리 16px. 서버 응답에 사진이 없어 글 카드(`data-photo="none"`, 시안에 없는 E-TDY-4)로 그리고,
 * 시안 `.rc` 처럼 왼쪽 아래에 종류 칩(핀 알약 자리, E-TDY-7), 오른쪽 아래에 보낸 이 아바타와 이름을 둔다. 0건이면 자리가 없다.
 */
export const ReceivedList = ({
  items,
  isError,
  onRetry,
}: ReceivedListProps) => {
  if (isError) {
    return (
      <EmptyState
        role="alert"
        title="받은 것을 불러오지 못했어요"
        description="오늘 할 일과 회고는 그대로 쓸 수 있어요"
        action={
          onRetry && (
            <Button
              variant="secondary"
              size="compact"
              onClick={onRetry}
            >
              다시
            </Button>
          )
        }
      />
    );
  }
  if (items.length === 0) return null;

  return (
    <section
      aria-label="받은 것"
      className="gap-block-gap flex flex-col"
    >
      <div className="gap-content-gap flex items-baseline">
        <SectionTitle>받은 것</SectionTitle>
        <small className="font-label-normal text-gray-9">{items.length}</small>
        <Link
          href={PRIVATE.DASHBOARD.UNIT_NOTES}
          className="font-label-heading text-orange-11 min-h-touch-min ml-auto inline-flex items-center"
        >
          전체 보기
        </Link>
      </div>
      <ul className="gap-odok-recv-gap shell:auto-cols-[minmax(var(--spacing-odok-recv-card),1fr)] grid snap-x snap-mandatory auto-cols-[62%] grid-flow-col overflow-x-auto pb-1.5">
        {items.map((message) => (
          <li
            key={message.id}
            data-testid="received-card"
            data-photo="none"
            className="aspect-odok-recv rounded-section border-line-line1 bg-gray-1 p-card-pad shadow-odok-card gap-content-gap relative flex snap-start flex-col border"
          >
            <Link
              href={PRIVATE.ROOM.DETAIL(message.roomId)}
              aria-label={`${messageText(message)} 보낸 수업으로 가기`}
              className="rounded-section absolute inset-0 z-10"
            />
            <p className="font-body1-heading text-text-main line-clamp-5">
              {messageText(message)}
            </p>
            <span className="font-caption-normal text-gray-9">
              {shortDate(message.regDate)}
            </span>
            <span className="inset-x-card-pad bottom-card-pad absolute flex items-center justify-between">
              <span className="rounded-pill border-orange-9 text-orange-11 font-label-heading min-h-control-sm inline-flex items-center border-2 bg-white px-3">
                한마디
              </span>
              <span className="rounded-pill font-label-heading text-text-main gap-inline-gap flex items-center bg-white/90 py-0.5 pr-2.5 pl-0.5">
                <OdokImage
                  src={ODOK_ASSETS.icon.profileTeacher}
                  alt=""
                  data-testid="received-card-avatar"
                  className="size-8 rounded-full object-cover"
                />
                선생님
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
