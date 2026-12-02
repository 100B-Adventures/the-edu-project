'use client';

import Link from 'next/link';

import { type RoomLecture } from '@/entities/shell';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';

import { formatDuration, progressPercent } from './lecture-list-model';

type LectureListProps = {
  lectures: readonly RoomLecture[];
  /** 학생만 자기 진도 막대를 본다(선생님은 시청 기록이 없다). */
  showProgress: boolean;
};

/**
 * 교무실 강의 탭의 강의 목록(시안 t-room.html `.lec`): 왼쪽 16:9 썸네일(길이 알약·아래 진행 막대),
 * 가운데 제목과 상태, 줄을 누르면 강좌 수강 화면. 자료 PDF 는 저장하는 곳이 없어 그리지 않는다(FDD 에 출처 없음).
 */
export const LectureList = ({ lectures, showProgress }: LectureListProps) => (
  <ul
    aria-label="강의 목록"
    data-testid="lecture-list"
    className="border-line-line1 rounded-card overflow-hidden border bg-white"
  >
    {lectures.map((lecture, index) => {
      const percent = progressPercent(lecture.progressStatus);
      const duration = formatDuration(lecture.durationSec);
      return (
        <li
          key={lecture.lessonId}
          className={cn(index > 0 && 'border-line-line1 border-t')}
        >
          <Link
            href={PRIVATE.COURSE.LEARN(lecture.courseId)}
            data-testid="lecture-row"
            className="gap-block-gap px-card-pad py-content-gap hover:bg-gray-1 flex items-center"
          >
            <span className="rounded-card relative block aspect-video w-40 shrink-0 overflow-hidden bg-black">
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
              {showProgress && percent > 0 && (
                <i
                  aria-hidden
                  className={cn(
                    'bg-orange-9 absolute bottom-0 left-0 block h-1',
                    percent === 100 ? 'w-full' : 'w-1/2'
                  )}
                />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <b className="font-body1-heading text-text-main block truncate">
                {lecture.orderNo}강 {lecture.title}
              </b>
              {showProgress && (
                <small className="font-caption-normal text-gray-9 block">
                  {percent === 100
                    ? '다 봤어요'
                    : percent > 0
                      ? '보는 중'
                      : '아직 안 봤어요'}
                </small>
              )}
            </span>
          </Link>
        </li>
      );
    })}
  </ul>
);
