import Link from 'next/link';

import { cn } from '@/shared/lib';

import { ProgressRing } from './progress-ring';

type RoomCardProps = {
  name: string;
  teacherName?: string | null;
  memberCounts?: { teacher: number; student: number };
  noteCount?: number;
  lectureCount?: number;
  /** 머리 카드 위 작은 글("교무실"·"스터디룸 · 1:1 수업"). 없으면 안 그린다. */
  kindLabel?: string;
  /** 머리 카드 왼쪽 방 그림 주소. 없으면 안 그린다. */
  artSrc?: string;
  /** 선생님 줄 아래 한 줄(녹화 강의 수·기간). 없으면 안 그린다. */
  metaLine?: string;
  /** 머리 카드 오른쪽 진행률 막대. 없으면 안 그린다. */
  progress?: { label: string; percent: number };
  /** 58일 프로그램 진행 고리. 있으면 방 그림·진행 막대 자리에 이것을 그린다. */
  ring?: { day: number; total: number };
  href?: string;
  selected?: boolean;
  variant?: 'office' | 'chip' | 'row';
  className?: string;
};

/** 방 카드. office = 교무실 머리 카드, chip = 방 전환 칩, row = 진입 줄. */
export const RoomCard = ({
  name,
  teacherName,
  memberCounts,
  noteCount,
  lectureCount,
  kindLabel,
  artSrc,
  metaLine,
  progress,
  ring,
  href,
  selected = false,
  variant = 'office',
  className,
}: RoomCardProps) => {
  if (variant === 'chip') {
    const chip = cn(
      'min-h-touch-min px-button-chip-x rounded-pill font-label-heading inline-flex max-w-60 shrink-0 items-center border whitespace-nowrap',
      // 방 전환 칩의 선택은 주황 테두리다. 검정 채움은 과목 칩 몫이라 한 줄에 선택 색이 둘 나오지 않는다.
      selected
        ? 'border-orange-9 bg-orange-1 text-orange-11'
        : 'border-line-line1 text-text-main bg-white',
      className
    );
    return href ? (
      <Link
        href={href}
        className={chip}
        aria-current={selected ? 'page' : undefined}
      >
        <span className="truncate">{name}</span>
      </Link>
    ) : (
      <span className={chip}>
        <span className="truncate">{name}</span>
      </span>
    );
  }

  const stats = [
    memberCounts
      ? `선생님 ${memberCounts.teacher} · 학생 ${memberCounts.student}`
      : null,
    noteCount !== undefined ? `노트 ${noteCount}` : null,
    lectureCount !== undefined ? `강의 ${lectureCount}` : null,
  ].filter(Boolean);

  const body = (
    <>
      <div className="min-w-0">
        {kindLabel && (
          <span className="font-caption-heading text-orange-11">
            {kindLabel}
          </span>
        )}
        <h2 className="font-headline2-heading text-text-main text-heading-wrap line-clamp-2">
          {name}
        </h2>
        {teacherName && (
          <p className="font-body2-normal text-gray-9">{teacherName} 선생님</p>
        )}
      </div>
      {metaLine && (
        <p
          data-testid="office-meta-line"
          className="font-caption-normal text-gray-9 numeric-tabular"
        >
          {metaLine}
        </p>
      )}
      {stats.length > 0 && (
        <p className="font-caption-normal text-gray-9 numeric-tabular">
          {stats.join('  ·  ')}
        </p>
      )}
      {progress && !ring && (
        <div
          data-testid="office-progress"
          className="gap-inline-gap flex max-w-80 flex-col"
        >
          <span className="font-caption-heading text-text-main numeric-tabular flex justify-between">
            <span>{progress.label}</span>
            <span>{progress.percent}%</span>
          </span>
          <span
            role="progressbar"
            aria-label={progress.label}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            className="bg-gray-3 rounded-pill block h-2 overflow-hidden"
          >
            <span
              className="bg-orange-9 rounded-pill block h-full"
              style={{ width: `${progress.percent}%` }}
            />
          </span>
        </div>
      )}
    </>
  );

  const card = (
    <section
      className={cn(
        'border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white',
        (artSrc || ring) && 'gap-block-gap flex-row items-center',
        variant === 'row' && 'flex-row items-center justify-between',
        className
      )}
    >
      {ring ? (
        <>
          <ProgressRing
            day={ring.day}
            total={ring.total}
          />
          <div className="gap-content-gap flex min-w-0 flex-col">{body}</div>
        </>
      ) : artSrc ? (
        <>
          <span
            data-testid="office-header-art"
            className="border-line-line1 rounded-card flex size-24 flex-none items-center justify-center overflow-hidden border bg-white"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={artSrc}
              alt="스터디룸 그림"
              className="size-20 object-contain"
            />
          </span>
          <div className="gap-content-gap flex min-w-0 flex-col">{body}</div>
        </>
      ) : (
        body
      )}
    </section>
  );
  return href ? <Link href={href}>{card}</Link> : card;
};
