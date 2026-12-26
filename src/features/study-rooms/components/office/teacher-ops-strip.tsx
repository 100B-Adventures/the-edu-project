import Link from 'next/link';

import { type RoomLecture } from '@/entities/shell';
import { PRIVATE } from '@/shared/constants';

import { LatestLectureRow, PendingQuestionList } from './teacher-ops-previews';
import {
  type UpcomingHomeworkItem,
  formatDeadline,
} from './upcoming-homework-model';

type TeacherOpsStripProps = {
  studyRoomId: number;
  pendingQuestions: number;
  courseQuery: string;
  /** 방 요약의 강의 수. 없으면 숫자를 쓰지 않는다. */
  lectureCount?: number | null;
  /** 가까운 마감 과제(있는 API 값). 제출 인원은 목록 응답에 없어 쓰지 않는다. */
  upcomingHomework?: readonly UpcomingHomeworkItem[];
  /** 공지 칸을 이 줄 안에 둘지. 두 열 격자에서는 공지가 오른쪽 칸에 있어 false. */
  withNotice?: boolean;
  /** 방의 가장 최근 강의. 두 열 격자의 강의 운영 카드에만 그린다. */
  latestLecture?: RoomLecture | null;
};

const ACTION =
  'border-line-line2 rounded-button font-label-heading text-text-main min-h-touch-min inline-flex items-center border px-3';
export const PRIMARY_ACTION =
  'bg-gray-12 rounded-button font-label-heading min-h-touch-min inline-flex items-center px-3 text-white';

/**
 * 오늘 할 운영(3.1.9 t-room 의 강의 운영·과제 제출 현황·답해야 할 질문·공지).
 * 서버에 값이 있는 칸(강의 수·가까운 마감 과제·답 대기 질문 수)만 값을 쓰고, 없는 값(제출 n/N, 시청률)은 만들지 않는다.
 */
export const TeacherOpsStrip = ({
  studyRoomId,
  pendingQuestions,
  courseQuery,
  lectureCount,
  upcomingHomework = [],
  withNotice = true,
  latestLecture,
}: TeacherOpsStripProps) => {
  const base = `/study-rooms/${studyRoomId}`;
  const homeworks = upcomingHomework.slice(0, 2);
  return (
    <section
      aria-label={withNotice ? '오늘 할 운영' : '운영 현황'}
      className="gap-content-gap flex min-w-0 flex-col"
      data-testid="teacher-ops-strip"
    >
      <h2
        className={
          withNotice ? 'font-headline2-heading text-text-main' : 'sr-only'
        }
      >
        {withNotice ? '오늘 할 운영' : '운영 현황'}
      </h2>
      <ul
        className={
          withNotice
            ? 'gap-content-gap grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
            : 'gap-block-gap flex flex-col'
        }
      >
        <li className="border-line-line1 rounded-card p-card-pad flex flex-col gap-2 border bg-white">
          <span className="font-body1-heading text-text-main">강의 운영</span>
          <span className="font-body2-normal text-gray-9">
            {typeof lectureCount === 'number'
              ? `강의 ${lectureCount}개`
              : '강의 수를 불러오지 못했어요'}
          </span>
          {latestLecture && <LatestLectureRow lecture={latestLecture} />}
          <Link
            href={`${base}/note${courseQuery}`}
            className={`${PRIMARY_ACTION} self-start`}
          >
            강의 관리
          </Link>
        </li>
        <li className="border-line-line1 rounded-card p-card-pad flex flex-col gap-2 border bg-white">
          <span className="font-body1-heading text-text-main">
            과제 제출 현황
          </span>
          {homeworks.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {homeworks.map((item) => (
                <li
                  key={item.id}
                  className="font-body2-normal text-gray-9 truncate"
                >
                  {item.title} · {formatDeadline(item.deadline)} 마감
                </li>
              ))}
            </ul>
          ) : (
            <span className="font-body2-normal text-gray-9">
              다가오는 과제가 없어요
            </span>
          )}
          <div className="flex flex-wrap gap-2">
            <Link
              href={PRIVATE.HOMEWORK.CREATE(studyRoomId)}
              className={PRIMARY_ACTION}
            >
              새 과제 만들기
            </Link>
            <Link
              href={`${PRIVATE.HOMEWORK.LIST(studyRoomId)}${courseQuery}`}
              className={ACTION}
            >
              미제출 학생 보기
            </Link>
          </div>
        </li>
        <li className="border-line-line1 rounded-card p-card-pad flex flex-col gap-2 border bg-white">
          <span className="font-body1-heading text-text-main">
            {pendingQuestions > 0
              ? `답해야 할 질문 ${pendingQuestions}`
              : '답해야 할 질문'}
          </span>
          <span className="font-body2-normal text-gray-9">
            {pendingQuestions > 0
              ? '답을 기다리는 질문이 있어요'
              : '답을 기다리는 질문이 없어요'}
          </span>
          {!withNotice && pendingQuestions > 0 && (
            <PendingQuestionList studyRoomId={studyRoomId} />
          )}
          <Link
            href={`${base}/qna${courseQuery}`}
            className={`${ACTION} self-start`}
          >
            질문 보기
          </Link>
        </li>
        {withNotice && (
          <li className="border-line-line1 rounded-card p-card-pad flex flex-col gap-2 border bg-white">
            <span className="font-body1-heading text-text-main">공지</span>
            <Link
              href={`${base}/notice${courseQuery}`}
              className={`${PRIMARY_ACTION} self-start`}
            >
              공지 쓰기
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
};
