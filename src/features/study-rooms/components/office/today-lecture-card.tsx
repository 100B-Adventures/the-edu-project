'use client';

import Link from 'next/link';

import { type RoomLecture } from '@/entities/shell';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';

import { formatDuration } from './lecture-list-model';

/** 오늘 이어 볼 강의: 안 끝낸 첫 강의, 모두 봤으면 맨 처음 강의. */
export const pickTodayLecture = (
  lectures: readonly RoomLecture[]
): RoomLecture | null =>
  lectures.find((lecture) => lecture.progressStatus !== 'COMPLETED') ??
  lectures[0] ??
  null;

/**
 * 시안 3.1.9 day-room(전 폭)·room-student 390 의 "오늘 강의" 카드. 학생이 교무실에 들어오면 첫 줄에서 이어 볼 강의를 바로 본다.
 * 서버가 시청 위치(18:42 같은 값)를 주지 않아 위치 문구는 만들지 않는다.
 */
export const TodayLectureCard = ({
  lectures,
  className,
}: {
  lectures: readonly RoomLecture[];
  className?: string;
}) => {
  const lecture = pickTodayLecture(lectures);
  if (!lecture) return null;
  const duration = formatDuration(lecture.durationSec);
  return (
    <section
      id="office-lecture"
      aria-label="오늘 강의"
      data-testid="today-lecture-card"
      className={cn(
        'border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white',
        className
      )}
    >
      <div className="flex items-baseline justify-between">
        <h2 className="font-headline2-heading text-text-main">오늘 강의</h2>
        <small className="font-label-heading text-gray-9">
          강의 {lectures.length}개
        </small>
      </div>
      <div className="gap-content-gap grid grid-cols-[auto_minmax(0,1fr)] items-center">
        <span className="rounded-card relative block aspect-video w-28 shrink-0 overflow-hidden bg-black">
          {lecture.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={lecture.thumbnailUrl}
              alt=""
              className="size-full object-cover"
            />
          ) : null}
          {duration && (
            <em className="font-caption-heading absolute right-1 bottom-1 rounded-sm bg-black/70 px-1 text-white not-italic">
              {duration}
            </em>
          )}
        </span>
        <b className="font-body1-heading text-text-main line-clamp-2">
          {lecture.orderNo}강 · {lecture.title}
        </b>
      </div>
      <Button
        asChild
        size="cta"
        className="shell:w-fit shell:self-end"
      >
        <Link href={PRIVATE.COURSE.LEARN(lecture.courseId)}>이어 보기</Link>
      </Button>
    </section>
  );
};
