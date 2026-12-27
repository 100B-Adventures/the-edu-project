'use client';

import type { ReactNode } from 'react';

import type { OfficeSummary } from '@/entities/shell/types';
import { useGetStudentNoteMembers } from '@/features/study-notes/hooks';
import { transformMembersData } from '@/features/study-notes/model/transform';
import { withTeacherTitle } from '@/shared/lib/teacher-title';

import {
  MEMBER_STRIP_LIMIT,
  initialOf,
  pickStripStudents,
} from './member-strip-model';
import { ProgramRingSlot } from './program-ring';
import {
  type UpcomingHomeworkItem,
  type UpcomingHomeworkStatus,
  formatDeadline,
} from './upcoming-homework-model';

const FACE_COUNT = 4;

type StudentRoomHeroProps = {
  studyRoomId: number;
  summary: OfficeSummary;
  homeworkStatus: UpcomingHomeworkStatus;
  homework: readonly UpcomingHomeworkItem[];
  /** 내 차례 줄(MyTurnStrip). 머리 카드 안 아래에 들어간다(화면 정의서 day.room 요소 10~13). */
  children?: ReactNode;
};

/**
 * 학생 스터디룸 머리 카드(화면 정의서 day.room 요소 9). 왼쪽 58칸 진행 고리(58일 방만),
 * 방 이름 · 선생님 · 다음 마감 · 구성원 얼굴 4 + "N명이 함께 공부 중". 방 그림과 기간 막대는 두지 않는다.
 * "N명" 은 방 구성원 수(summary.memberCounts.student) 그대로이고, 얼굴은 구성원 응답의 앞 사람이다.
 */
export const StudentRoomHero = ({
  studyRoomId,
  summary,
  homeworkStatus,
  homework,
  children,
}: StudentRoomHeroProps) => {
  const membersQuery = useGetStudentNoteMembers({
    studyRoomId,
    page: 0,
    size: MEMBER_STRIP_LIMIT * 2,
    enabled: true,
  });
  const students = pickStripStudents(
    transformMembersData(membersQuery.data?.data)
  );
  const faces = [
    summary.teacherName ?? '선생님',
    ...students.map((student) => student.name),
  ].slice(0, FACE_COUNT);
  const studentCount = summary.memberCounts.student;
  const isProgram = summary.roomKind === 'PROGRAM_58';
  const next = homework[0];
  const deadlineText =
    homeworkStatus === 'ready' && next
      ? `다음 마감 ${formatDeadline(next.deadline)}`
      : homeworkStatus === 'empty'
        ? '이번 주 마감 없음'
        : '';

  return (
    <section
      aria-label="스터디룸 머리"
      data-testid="student-room-hero"
      className="border-line-line1 rounded-card p-card-pad gap-x-block-gap tablet:grid-cols-[8.25rem_minmax(0,1fr)] grid grid-cols-[5.125rem_minmax(0,1fr)] items-center border bg-white"
    >
      {isProgram && <ProgramRingSlot />}
      <div
        className={
          isProgram ? 'min-w-0' : 'tablet:col-span-2 col-span-2 min-w-0'
        }
      >
        <span className="font-caption-heading text-orange-11">
          {isProgram ? '스터디룸 · 58일 프로그램' : '스터디룸'}
        </span>
        <h1 className="font-headline1-heading text-text-main text-heading-wrap line-clamp-2">
          {summary.roomName}
        </h1>
        <p className="font-body2-normal text-gray-9">
          {[
            summary.teacherName ? withTeacherTitle(summary.teacherName) : '',
            deadlineText,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <div
          data-testid="student-room-hero-faces"
          className="gap-inline-gap mt-1 flex items-center"
        >
          <span className="flex -space-x-2">
            {faces.map((name, index) => (
              <span
                key={`${name}-${index}`}
                aria-hidden
                className="bg-gray-2 text-gray-9 font-caption-heading flex size-7 items-center justify-center rounded-full border-2 border-white"
              >
                {initialOf(name)}
              </span>
            ))}
          </span>
          <b className="font-caption-heading text-text-main">
            {studentCount <= 1
              ? '선생님과 나'
              : `${studentCount}명이 함께 공부 중`}
          </b>
        </div>
      </div>
      {children && <div className="col-span-2 min-w-0">{children}</div>}
    </section>
  );
};
