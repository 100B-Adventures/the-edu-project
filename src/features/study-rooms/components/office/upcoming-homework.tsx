import { useState } from 'react';

import Link, { useLinkStatus } from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';

import {
  type UpcomingHomeworkItem,
  type UpcomingHomeworkStatus,
  deadlineBadge,
  formatDeadline,
} from './upcoming-homework-model';

type UpcomingHomeworkProps = {
  studyRoomId: number;
  status: UpcomingHomeworkStatus;
  items: readonly UpcomingHomeworkItem[];
  /** 처음 3건 밖의 과제. "과제 N개 더 보기" 를 누르면 그 자리에 붙고 단추는 사라진다(화면 정의서 day.room 요소 14). */
  restItems?: readonly UpcomingHomeworkItem[];
  onRetry: () => void;
  /** 빈 상태 문구를 화면 정의서대로 두 줄(제목 + 안내)로 쓴다. 없으면 한 줄 기본 문구. */
  emptyHint?: { title: string; hint: string };
};

/**
 * 교무실 오른쪽 "다가오는 과제" 칸(시안 t-room.html:89 `.rside .card` + `.tl` 세로 줄).
 * 가까운 마감 3건을 세로 줄 위 점으로 잇고, 첫 줄(가장 가까운 것)만 주황 점. 0건이면 빈 상태 문구를 남긴다.
 */
/** 이동이 느릴 때 눌렸음을 바로 보인다(누르면 아무 일 없는 것처럼 보이는 것을 막는다). */
const LinkPending = () => {
  const { pending } = useLinkStatus();
  return pending ? (
    <small
      role="status"
      className="font-caption-normal text-orange-9 block"
    >
      여는 중
    </small>
  ) : null;
};

export const UpcomingHomework = ({
  studyRoomId,
  status,
  items,
  restItems = [],
  onRetry,
  emptyHint,
}: UpcomingHomeworkProps) => {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? [...items, ...restItems] : items;
  return (
    <section
      id="office-homework"
      aria-label="다가오는 과제"
      aria-busy={status === 'loading'}
      data-testid="upcoming-homework"
      className="border-line-line1 rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
    >
      <div className="gap-content-gap flex items-baseline justify-between">
        <h3 className="font-headline2-heading text-text-main">다가오는 과제</h3>
        <Link
          href={`/study-rooms/${studyRoomId}/homework`}
          data-testid="upcoming-homework-all"
          className="font-caption-heading text-gray-9 min-h-touch-min inline-flex items-center underline"
        >
          전체 보기
        </Link>
      </div>
      {status === 'loading' && (
        <p className="font-body2-normal text-gray-9">불러오는 중이에요</p>
      )}
      {status === 'error' && (
        <div className="gap-content-gap flex flex-col items-start">
          <p className="font-body2-normal text-gray-9">
            과제를 불러오지 못했어요
          </p>
          <Button
            type="button"
            variant="outlined"
            size="compact"
            onClick={onRetry}
          >
            다시 불러오기
          </Button>
        </div>
      )}
      {status === 'empty' && (
        <p
          data-testid="upcoming-homework-empty"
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
            '이번 주 과제가 없어요'
          )}
        </p>
      )}
      {status === 'ready' && (
        <ol className="border-line-line1 ml-1 flex flex-col border-l-2">
          {shown.map((item, index) => (
            <li
              key={item.id}
              className="relative pb-3 pl-4 last:pb-0"
            >
              <span
                aria-hidden
                className={cn(
                  'absolute top-1 -left-1.75 size-3 rounded-full border-2 bg-white',
                  index === 0
                    ? 'border-orange-9 bg-orange-9'
                    : 'border-line-line1'
                )}
              />
              <Link
                href={PRIVATE.HOMEWORK.DETAIL(studyRoomId, item.id)}
                className="block min-w-0 break-words"
              >
                <b className="font-body2-heading text-text-main block">
                  {item.title}
                </b>
                <small className="font-caption-normal text-gray-9">
                  {[deadlineBadge(item), formatDeadline(item.deadline)]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
                <LinkPending />
              </Link>
            </li>
          ))}
        </ol>
      )}
      {status === 'ready' && !expanded && restItems.length > 0 && (
        <Button
          type="button"
          variant="unstyled"
          size="none"
          data-testid="upcoming-homework-more"
          onClick={() => setExpanded(true)}
          className="font-caption-heading text-gray-9 min-h-touch-min self-start"
        >
          과제 {restItems.length}개 더 보기
        </Button>
      )}
    </section>
  );
};
