'use client';

import Link from 'next/link';

import { type RoomLecture } from '@/entities/shell';
import { useQnAsQuery } from '@/features/qna/services/query';
import { getRelativeTimeString } from '@/shared/lib/utils';

import { formatDuration } from './lecture-list-model';

/** 강의 운영 카드의 최근 강의 한 줄(시안 t-room `.lecture`). 완료 인원·평균 시청률은 서버 값이 없어 쓰지 않는다. */
export const LatestLectureRow = ({
  lecture,
  action,
}: {
  lecture: RoomLecture;
  /** 줄 오른쪽 끝(좁은 화면은 글 아래) 단추. */
  action?: React.ReactNode;
}) => {
  const duration = formatDuration(lecture.durationSec);
  return (
    <div
      data-testid="ops-latest-lecture"
      // 시안 t-room .lecture: 150 | 글 | 단추, 좁으면 104 | 글 위에 단추 아래.
      className="tablet:grid-cols-[auto_minmax(0,1fr)_auto] grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-1"
    >
      <span className="rounded-card tablet:row-span-1 tablet:h-21.5 tablet:w-37.5 relative row-span-2 block h-17 w-26 overflow-hidden bg-white">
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
      {action && <span className="justify-self-start">{action}</span>}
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
    pageable: { page: 0, size: PREVIEW_COUNT, sort: [] },
    status: 'PENDING', // 서버가 거른다. 최신 목록을 받아 거르면 오래된 미답 질문이 빠진다.
    sort: 'LATEST',
  });
  const waiting = query.data?.content ?? [];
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
