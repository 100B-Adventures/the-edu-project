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
  'rounded-card border-line-line1 p-card-pad min-h-touch-min flex flex-col items-start gap-1 border bg-white text-left';
const HOT = 'border-orange-9 bg-orange-1';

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
      className="gap-content-gap shell:grid-cols-4 grid grid-cols-1"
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
        <button
          type="button"
          data-testid="my-turn-homework"
          onClick={() => jump(MY_TURN_ANCHORS.homework)}
          className={CELL}
        >
          <small className="font-caption-heading text-gray-9">
            오늘 낼 과제
          </small>
          <b className="font-body2-heading text-text-main">없어요</b>
        </button>
      )}
      <button
        type="button"
        data-testid="my-turn-qna"
        onClick={() => jump(MY_TURN_ANCHORS.qna)}
        className={CELL}
      >
        <small className="font-caption-heading text-gray-9">내 질문</small>
        <b className="font-body2-heading text-text-main">질문과 답변 보기</b>
      </button>
      {lecture ? (
        <button
          type="button"
          data-testid="my-turn-lecture"
          onClick={() => jump(MY_TURN_ANCHORS.lecture)}
          className={CELL}
        >
          <small className="font-caption-heading text-gray-9">
            이어 볼 강의
          </small>
          <b className="font-body2-heading text-text-main line-clamp-2">
            {lecture.orderNo}강 · {lecture.title}
          </b>
        </button>
      ) : (
        <span className={CELL}>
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
      >
        {next ? (
          <Link href={PRIVATE.HOMEWORK.DETAIL(studyRoomId, next.id)}>
            과제 이어 풀기
          </Link>
        ) : (
          <Link href={PRIVATE.DASHBOARD.STUDENT}>오늘 할 일 보기</Link>
        )}
      </Button>
    </section>
  );
};
