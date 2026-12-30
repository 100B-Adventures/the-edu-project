'use client';

import Link from 'next/link';

import { type RoomLecture } from '@/entities/shell';
import { Skeleton } from '@/shared/components/loading';
import { Button } from '@/shared/components/ui/button';
import { EmptyState } from '@/shared/components/ui/empty-state';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { FileText, PlayCircle } from 'lucide-react';

import {
  formatDuration,
  progressLabel,
  progressPercent,
} from './lecture-list-model';

type LectureListProps = {
  lectures: readonly RoomLecture[];
  status: 'loading' | 'error' | 'empty' | 'ready';
  /** 학생만 자기 진도 막대를 본다(선생님은 시청 기록이 없다). */
  showProgress: boolean;
  onRetry: () => void;
};

/**
 * 교무실 강의 탭의 강의 목록(시안 t-room.html `.lec`): 왼쪽 16:9 썸네일(길이 알약·아래 진행 막대),
 * 가운데 제목과 상태, 줄을 누르면 강좌 수강 화면. 자료 API 필드가 없으면 시안의 자료 칸에 빈 상태를 보인다.
 */
export const LectureList = ({
  lectures,
  status,
  showProgress,
  onRetry,
}: LectureListProps) => {
  if (status === 'loading') {
    return (
      <section
        aria-label="강의 목록"
        aria-busy="true"
        data-testid="lecture-list-loading"
        className="border-line-line1 rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
      >
        <Skeleton.Block className="h-28 w-full" />
        <Skeleton.Block className="h-28 w-full" />
      </section>
    );
  }

  if (status === 'error') {
    return (
      <section
        aria-label="강의 목록"
        data-testid="lecture-list-error"
        className="border-line-line1 rounded-card px-empty-pad-x py-empty-pad-y gap-content-gap flex flex-col items-center border bg-white text-center"
      >
        <p className="font-body2-heading text-text-main">
          강의를 불러오지 못했어요
        </p>
        <Button
          type="button"
          variant="outlined"
          size="compact"
          onClick={onRetry}
        >
          강의 다시 불러오기
        </Button>
      </section>
    );
  }

  if (status === 'empty') {
    return (
      <EmptyState
        aria-label="강의 목록"
        data-testid="lecture-list-empty"
        title="아직 올린 강의가 없어요"
        description="강의가 올라오면 영상과 진행 상태를 여기에서 볼 수 있어요."
        icon={<PlayCircle aria-hidden />}
      />
    );
  }

  return (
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
              className="gap-block-gap px-card-pad py-content-gap hover:bg-gray-1 grid grid-cols-[auto_minmax(0,1fr)] items-center"
            >
              <span className="rounded-card shell:w-40 relative block aspect-video w-28 shrink-0 overflow-hidden bg-white">
                {/* 썸네일이 없으면 최근 강의 카드와 같은 방 그림. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={lecture.thumbnailUrl || '/studyroom/room-art.jpg'}
                  alt=""
                  className="size-full object-cover"
                />
                {duration && (
                  <em className="font-caption-heading absolute right-1 bottom-1 rounded-sm bg-black/70 px-1 text-white not-italic">
                    {duration}
                  </em>
                )}
                {showProgress && percent === 100 && (
                  <i
                    aria-hidden
                    data-testid="lecture-progress-bar"
                    className="bg-orange-9 absolute bottom-0 left-0 block h-1 w-full"
                  />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <b className="font-body1-heading text-text-main block truncate">
                  {lecture.orderNo}강 {lecture.title}
                </b>
                {showProgress && (
                  <small className="font-caption-normal text-gray-9 block">
                    {progressLabel(lecture.progressStatus)}
                  </small>
                )}
              </span>
            </Link>
            {lecture.materialUrl && (
              <a
                href={lecture.materialUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="lecture-material"
                className="font-caption-heading text-text-main border-line-line1 rounded-button gap-inline-gap min-h-touch-min mr-card-pad mb-content-gap inline-flex items-center border px-2"
              >
                <FileText
                  aria-hidden
                  className="size-4"
                />
                자료 PDF
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
};
