'use client';

import Link from 'next/link';

import { type RoomLecture } from '@/entities/shell';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';

import { pickTodayLecture } from './today-lecture-card';
import {
  type UpcomingHomeworkItem,
  deadlineBadge,
} from './upcoming-homework-model';

/** 같은 화면 안 칸으로 스크롤하는 자리의 id(시안 day-room data-jump tk·q·lec). */
export const MY_TURN_ANCHORS = {
  homework: 'office-homework',
  qna: 'office-qna',
  lecture: 'office-lecture',
} as const;

type MyTurnStripProps = {
  studyRoomId: number;
  /** 마감이 가까운 순으로 남은 과제. 비면 "없어요" 상태다. */
  homework: readonly UpcomingHomeworkItem[];
  lectures: readonly RoomLecture[];
};

/** "2026-12-03T23:59:00" → "23:59". 못 읽으면 빈 글자. */
const deadlineTime = (deadline: string) =>
  /[T ](\d{2}:\d{2})/.exec(deadline)?.[1] ?? '';

const jump = (id: string) =>
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });

const CELL =
  'rounded-card bg-gray-1 min-h-touch-min flex min-w-0 flex-col items-start gap-0.5 px-3 py-2.5 text-left';
const HOT = 'bg-orange-1';
/** 767 이하 2칸 배치에서 셋째 칸은 한 줄을 다 쓴다(화면 정의서 day.room 값 표 내 차례 줄). */
const THIRD = 'max-tablet:col-span-2';

/**
 * 시안 day-room v3.1.13 "내 차례" 줄(화면 정의서 day.room 요소 10~13): 학생이 방에 들어오면
 * 오늘 낼 과제 · 내 질문 · 이어 볼 강의를 머리 카드 아래에서 바로 보고, 주 버튼 하나로 이어 푼다.
 * 낼 과제가 없으면 주 버튼이 "오늘 할 일 보기"(내 학습)로 바뀐다(시안 E-ROOM-3).
 * 서버가 내 질문의 새 답 수를 주지 않아 숫자 표시는 만들지 않는다.
 */
export const MyTurnStrip = ({
  studyRoomId,
  homework,
  lectures,
}: MyTurnStripProps) => {
  const today = homework.find((item) => item.deadlineLabel === 'TODAY');
  const next = today ?? homework[0];
  const lecture = pickTodayLecture(lectures);
  const time = next ? deadlineTime(next.deadline) : '';

  return (
    <section
      aria-label="내 차례"
      data-testid="my-turn-strip"
      className="border-line-line1 gap-inline-gap tablet:grid-cols-3 shell:grid-cols-[repeat(3,minmax(0,1fr))_auto] mt-3.5 grid grid-cols-2 border-t pt-3.5"
    >
      {next ? (
        <Link
          href={PRIVATE.HOMEWORK.DETAIL(studyRoomId, next.id)}
          data-testid="my-turn-homework"
          className={cn(CELL, HOT)}
        >
          <small className="font-caption-heading text-gray-9">
            {today
              ? `오늘 낼 과제${time ? ` · ${time} 마감` : ''}`
              : `다음 과제 · ${deadlineBadge(next)}`}
          </small>
          <b className="font-body2-heading text-text-main line-clamp-2">
            {next.title}
          </b>
        </Link>
      ) : (
        <Button
          type="button"
          variant="unstyled"
          data-testid="my-turn-homework"
          onClick={() => jump(MY_TURN_ANCHORS.homework)}
          className={CELL}
        >
          <small className="font-caption-heading text-gray-9">
            오늘 낼 과제
          </small>
          <b className="font-body2-heading text-text-main">없어요</b>
        </Button>
      )}
      <Button
        type="button"
        variant="unstyled"
        data-testid="my-turn-qna"
        onClick={() => jump(MY_TURN_ANCHORS.qna)}
        className={CELL}
      >
        <small className="font-caption-heading text-gray-9">내 질문</small>
        <b className="font-body2-heading text-text-main">질문과 답변 보기</b>
      </Button>
      {lecture ? (
        <Button
          type="button"
          variant="unstyled"
          data-testid="my-turn-lecture"
          onClick={() => jump(MY_TURN_ANCHORS.lecture)}
          className={cn(CELL, THIRD)}
        >
          <small className="font-caption-heading text-gray-9">
            이어 볼 강의
          </small>
          <b className="font-body2-heading text-text-main line-clamp-2">
            {lecture.orderNo}강 · {lecture.title}
          </b>
        </Button>
      ) : (
        <span className={cn(CELL, THIRD)}>
          <small className="font-caption-heading text-gray-9">
            이어 볼 강의
          </small>
          <b className="font-body2-heading text-text-main">아직 없어요</b>
        </span>
      )}
      <Button
        asChild
        size="cta"
        data-testid="my-turn-primary"
        className="tablet:col-span-3 shell:col-auto col-span-2"
      >
        {next ? (
          <Link href={PRIVATE.HOMEWORK.DETAIL(studyRoomId, next.id)}>
            과제 이어 풀기
          </Link>
        ) : (
          <Link
            href={PRIVATE.DASHBOARD.STUDENT}
            className="bg-orange-9! hover:bg-orange-10!"
          >
            오늘 할 일 보기
          </Link>
        )}
      </Button>
    </section>
  );
};
