'use client';

import { useState } from 'react';

import Link from 'next/link';

import type { TodayReceivedItem } from '@/entities/shell';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';
import { EmptyState } from '@/shared/components/ui/empty-state';
import { SectionTitle } from '@/shared/components/ui/page-title';
import { PRIVATE } from '@/shared/constants/route';

import { hrefOfTodayLink } from '../model/today-link';

type ReceivedListProps = {
  items: TodayReceivedItem[];
  /** 받아 오지 못했을 때(시안 E-TDY-1). 다시 부르는 함수가 있으면 "다시" 버튼을 준다. */
  isError?: boolean;
  onRetry?: () => void;
};

const CHIP_LABEL: Record<string, string> = {
  TEACHER_MESSAGE: '한마디',
  TEACHING_NOTE: '수업노트',
  QNA_ANSWER: '답변',
  HOMEWORK: '숙제',
};

/** 핀 알약(시안 `.pn`) 자리의 글자: 핀 카드는 "핀 N", 나머지는 종류 칩(E-TDY-7). */
const chipLabel = (item: TodayReceivedItem) =>
  item.kind.startsWith('PIN')
    ? `핀 ${item.pinCount ?? 1}`
    : (CHIP_LABEL[item.kind] ?? '받은 것');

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
  const [tinyIds, setTinyIds] = useState<ReadonlySet<TodayReceivedItem['id']>>(
    () => new Set()
  );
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
      id="received"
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
        {items.map((item) => {
          const href = hrefOfTodayLink(item.link);
          const photo = tinyIds.has(item.id) ? null : (item.photo ?? null);
          return (
            <li
              key={item.id}
              data-testid="received-card"
              data-photo={photo ? 'yes' : 'none'}
              className={`aspect-odok-recv rounded-section border-line-line1 shadow-odok-card relative snap-start overflow-hidden border ${photo ? 'bg-gray-1' : 'bg-orange-1 border-orange-3 p-card-pad gap-content-gap flex flex-col'}`}
            >
              {href && (
                <Link
                  href={href}
                  aria-label={`${item.title} 열기`}
                  className="rounded-section absolute inset-0 z-10"
                />
              )}
              {photo ? (
                <OdokImage
                  hideIfTiny
                  onTiny={() =>
                    setTinyIds((prev) => new Set(prev).add(item.id))
                  }
                  src={photo.url}
                  alt={photo.alt}
                  className="size-full object-cover object-top"
                />
              ) : (
                <p className="font-body1-heading text-text-main line-clamp-5">
                  {item.excerpt ?? item.title}
                </p>
              )}
              {photo && (
                <span className="font-body2-heading text-text-main absolute inset-x-0 top-0 truncate bg-gradient-to-b from-white to-transparent px-3 py-2.5">
                  {item.title}
                </span>
              )}
              <span className="inset-x-card-pad bottom-card-pad absolute flex items-center justify-between">
                <span className="rounded-pill border-orange-9 text-orange-11 font-label-heading min-h-control-sm inline-flex shrink-0 items-center border-2 bg-white px-3 whitespace-nowrap">
                  {chipLabel(item)}
                </span>
                {item.from && (
                  <span className="rounded-pill font-label-heading text-text-main gap-inline-gap flex min-w-0 items-center bg-white/90 py-0.5 pr-2.5 pl-0.5 whitespace-nowrap">
                    <OdokImage
                      src={
                        item.from.avatarUrl ?? ODOK_ASSETS.icon.profileTeacher
                      }
                      alt=""
                      data-testid="received-card-avatar"
                      className="size-8 rounded-full object-cover"
                    />
                    {item.from.name}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
