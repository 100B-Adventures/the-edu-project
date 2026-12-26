'use client';

import Link from 'next/link';

import { type RoomLecture } from '@/entities/shell';
import { useQnAsQuery } from '@/features/qna/services/query';
import { getRelativeTimeString } from '@/shared/lib/utils';

import { formatDuration } from './lecture-list-model';

/** 강의 운영 카드의 최근 강의 한 줄(시안 t-room `.lecture`). 완료 인원·평균 시청률은 서버 값이 없어 쓰지 않는다. */
export const LatestLectureRow = ({ lecture }: { lecture: RoomLecture }) => {
  const duration = formatDuration(lecture.durationSec);
  return (
    <div
      data-testid="ops-latest-lecture"
      className="gap-content-gap flex min-w-0 items-center"
    >
      <span className="rounded-card relative block aspect-video w-28 shrink-0 overflow-hidden bg-white">
        {/* 썸네일이 없으면 시안처럼 방 그림을 넣는다(검은 네모 금지). */}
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
      </span>
      <b className="font-body2-heading text-text-main line-clamp-2 min-w-0">
        {lecture.orderNo}강 · {lecture.title}
      </b>
    </div>
  );
};

const PREVIEW_COUNT = 2;

/** 답해야 할 질문 카드의 질문 줄(시안 t-room `.question`). 답 안 한 질문을 새 것부터 두 건 보인다. */
export const PendingQuestionList = ({
  studyRoomId,
}: {
  studyRoomId: number;
}) => {
  const query = useQnAsQuery('ROLE_TEACHER', {
    studyRoomId,
    pageable: { page: 0, size: 20, sort: [] },
    sort: 'LATEST',
  });
  const waiting = (query.data?.content ?? [])
    .filter((question) => question.status !== 'COMPLETED')
    .slice(0, PREVIEW_COUNT);
  if (waiting.length === 0) return null;
  return (
    <ul
      data-testid="ops-pending-questions"
      className="divide-line-line1 flex flex-col divide-y"
    >
      {waiting.map((question) => (
        <li key={question.id}>
          <Link
            href={`/study-rooms/${studyRoomId}/qna/${question.id}`}
            prefetch={false}
            className="min-h-touch-min flex min-w-0 flex-col py-2"
          >
            <b className="font-body2-heading text-text-main truncate">
              {question.authorName} · {question.title}
            </b>
            <small className="font-caption-normal text-gray-9">
              {getRelativeTimeString(question.regDate)} · 아직 답 없음
            </small>
          </Link>
        </li>
      ))}
    </ul>
  );
};
