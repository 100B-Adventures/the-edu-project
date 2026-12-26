import Link from 'next/link';

import { type RoomLecture } from '@/entities/shell';
import { Button } from '@/shared/components/ui/button';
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
  /** 과제 목록을 읽는 중·실패를 '과제가 없어요' 와 나눈다. */
  homeworkStatus?: 'loading' | 'error' | 'empty' | 'ready';
  onRetryHomework?: () => void;
  /** 공지 칸을 이 줄 안에 둘지. 두 열 격자에서는 공지가 오른쪽 칸에 있어 false. */
  withNotice?: boolean;
  /** 방의 가장 최근 강의. 두 열 격자의 강의 운영 카드에만 그린다. */
  latestLecture?: RoomLecture | null;
};

/** 카드 제목 줄. 두 열 격자에서는 수를 오른쪽 끝에 작게 둔다(시안 t-room .room-card header). */
const CardHead = ({ title, count }: { title: string; count?: string }) => (
  <div className="gap-content-gap flex items-baseline justify-between">
    <span className="office-card-title font-body1-heading text-text-main">
      {title}
    </span>
    {count && (
      <small className="font-caption-normal text-gray-9 shrink-0">
        {count}
      </small>
    )}
  </div>
);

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
  homeworkStatus = 'ready',
  onRetryHomework,
  withNotice = true,
  latestLecture,
}: TeacherOpsStripProps) => {
  const base = `/study-rooms/${studyRoomId}`;
  const homeworks = upcomingHomework.slice(0, 2);
  const lectureText =
    typeof lectureCount === 'number' ? `강의 ${lectureCount}개` : null;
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
        <li className="office-card border-line-line1 rounded-card p-card-pad flex flex-col gap-2 border bg-white">
          <CardHead
            title="강의 운영"
            count={!withNotice && lectureText ? lectureText : undefined}
          />
          {(withNotice || !lectureText) && (
            <span className="font-body2-normal text-gray-9">
              {lectureText ?? '강의 수를 불러오지 못했어요'}
            </span>
          )}
          {latestLecture ? (
            <LatestLectureRow
              lecture={latestLecture}
              action={
                <Link
                  href={`${base}/note${courseQuery}`}
                  className={PRIMARY_ACTION}
                >
                  강의 관리
                </Link>
              }
            />
          ) : (
            <Link
              href={`${base}/note${courseQuery}`}
              className={`${PRIMARY_ACTION} self-start`}
            >
              강의 관리
            </Link>
          )}
        </li>
        <li className="office-card border-line-line1 rounded-card p-card-pad flex flex-col gap-2 border bg-white">
          <CardHead
            title="과제 제출 현황"
            count={
              !withNotice && homeworkStatus === 'ready' && homeworks[0]
                ? `${formatDeadline(homeworks[0].deadline)} 마감`
                : undefined
            }
          />
          {homeworkStatus === 'loading' ? (
            <span className="font-body2-normal text-gray-9">
              불러오는 중이에요
            </span>
          ) : homeworkStatus === 'error' ? (
            <div className="gap-content-gap flex flex-col items-start">
              <span className="font-body2-normal text-gray-9">
                과제를 불러오지 못했어요
              </span>
              <Button
                type="button"
                variant="outlined"
                size="compact"
                onClick={onRetryHomework}
              >
                다시 불러오기
              </Button>
            </div>
          ) : homeworks.length > 0 ? (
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
        <li className="office-card border-line-line1 rounded-card p-card-pad flex flex-col gap-2 border bg-white">
          <CardHead
            title={
              withNotice && pendingQuestions > 0
                ? `답해야 할 질문 ${pendingQuestions}`
                : '답해야 할 질문'
            }
            count={
              !withNotice && pendingQuestions > 0
                ? `${pendingQuestions}개`
                : undefined
            }
          />
          {(withNotice || pendingQuestions === 0) && (
            <span className="font-body2-normal text-gray-9">
              {pendingQuestions > 0
                ? '답을 기다리는 질문이 있어요'
                : '답을 기다리는 질문이 없어요'}
            </span>
          )}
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
          <li className="office-card border-line-line1 rounded-card p-card-pad flex flex-col gap-2 border bg-white">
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
