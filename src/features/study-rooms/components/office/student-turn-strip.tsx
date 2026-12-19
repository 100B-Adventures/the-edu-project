import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';

import {
  type UpcomingHomeworkItem,
  deadlineBadge,
} from './upcoming-homework-model';

type StudentTurnStripProps = {
  studyRoomId: number;
  /** 가까운 마감 순으로 이미 추린 과제(방 구성원 확인 뒤에만 채워진다). */
  homework: readonly UpcomingHomeworkItem[];
  homeworkReady: boolean;
  /** 이어 볼 강의가 있으면 그 강의 학습 주소. */
  lectureHref: string | null;
};

const cellClass =
  'rounded-card bg-gray-1 px-3 py-2.5 min-w-0 flex flex-col gap-0.5 hover:bg-orange-1';

/**
 * 시안 3.1.13 day.room "내 차례" 줄: 낼 과제 · 내 질문 · 이어 볼 강의 세 칸과 주 버튼 하나("과제 이어 풀기").
 * 학생 교무실 머리 카드 바로 아래에 둬 첫 화면 안에서 지금 할 일을 누른다(AC-89c).
 * 내 질문의 새 답 숫자는 서버가 주지 않아 만들지 않고 질문 칸 주소만 잇는다.
 */
export const StudentTurnStrip = ({
  studyRoomId,
  homework,
  homeworkReady,
  lectureHref,
}: StudentTurnStripProps) => {
  const first = homework[0];
  const nothing = homeworkReady && !first && !lectureHref;
  return (
    <section
      aria-label="내 차례"
      data-testid="student-turn-strip"
      className="border-line-line1 rounded-card p-card-pad gap-content-gap shell:grid-cols-[repeat(3,minmax(0,1fr))_auto] shell:items-center grid grid-cols-1 border bg-white max-shell:order-1"
    >
      {nothing ? (
        <p
          data-testid="student-turn-empty"
          className="font-body2-normal text-gray-9 shell:col-span-3"
        >
          지금 할 일이 없어요 · 오늘 할 일을 보러 가요
        </p>
      ) : (
        <>
          {first ? (
            <Link
              href={PRIVATE.HOMEWORK.DETAIL(studyRoomId, first.id)}
              data-testid="student-turn-homework"
              className={cellClass}
            >
              <small className="font-caption-normal text-gray-9">
                오늘 낼 과제
              </small>
              <b className="font-body2-heading text-text-main line-clamp-1">
                {first.title}
              </b>
              <small className="font-caption-normal text-orange-9">
                {deadlineBadge(first)}
              </small>
            </Link>
          ) : (
            <Link
              href={`/study-rooms/${studyRoomId}/homework`}
              data-testid="student-turn-homework"
              className={cellClass}
            >
              <small className="font-caption-normal text-gray-9">낼 과제</small>
              <b className="font-body2-heading text-text-main">없어요</b>
            </Link>
          )}
          <Link
            href={`/study-rooms/${studyRoomId}/qna`}
            data-testid="student-turn-qna"
            className={cellClass}
          >
            <small className="font-caption-normal text-gray-9">내 질문</small>
            <b className="font-body2-heading text-text-main">답 확인하기</b>
          </Link>
          {lectureHref ? (
            <Link
              href={lectureHref}
              data-testid="student-turn-lecture"
              className={cellClass}
            >
              <small className="font-caption-normal text-gray-9">
                이어 볼 강의
              </small>
              <b className="font-body2-heading text-text-main">이어 보기</b>
            </Link>
          ) : (
            <span className={cellClass}>
              <small className="font-caption-normal text-gray-9">강의</small>
              <b className="font-body2-heading text-text-main">없어요</b>
            </span>
          )}
        </>
      )}
      <Button
        asChild
        size="cta"
        className="shell:w-fit"
      >
        {first ? (
          <Link
            href={PRIVATE.HOMEWORK.DETAIL(studyRoomId, first.id)}
            data-testid="student-turn-primary"
          >
            과제 이어 풀기
          </Link>
        ) : (
          <Link
            href="/dashboard/student"
            data-testid="student-turn-primary"
          >
            오늘 할 일 보기
          </Link>
        )}
      </Button>
    </section>
  );
};
