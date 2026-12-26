'use client';

import type { ReactNode } from 'react';

import Link from 'next/link';

import {
  useGetStudentNoteMembers,
  useGetTeacherNoteMembers,
} from '@/features/study-notes/hooks';
import { transformMembersData } from '@/features/study-notes/model/transform';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';

import {
  MEMBER_STRIP_LIMIT,
  hiddenStudentCount,
  initialOf,
  memberStatusLabel,
  pickStripStudents,
} from './member-strip-model';

export const OFFICE_MEMBERS_ANCHOR = 'office-members';

type MemberStripProps = {
  studyRoomId: number;
  role: 'teacher' | 'student';
  teacherName?: string | null;
  memberCounts: { teacher: number; student: number };
  /** 방 구성원으로 확인된 뒤에만 부른다(403 방지). */
  enabled: boolean;
  /** 구성원 줄 머리 오른쪽에 두는 관리 버튼(방 관리 서랍). */
  actions?: ReactNode;
  /** 학생 스터디룸(화면 정의서 day.room 요소 18): 4열 격자, 얼굴 8칸(선생님 + 학생, 넘으면 마지막 칸이 +N). */
  grid?: boolean;
};

const Avatar = ({
  name,
  src,
  accent = false,
}: {
  name: string;
  src?: string;
  accent?: boolean;
}) => (
  <span
    aria-hidden
    className={cn(
      'bg-gray-2 text-gray-9 font-body2-heading flex size-11 items-center justify-center overflow-hidden rounded-full',
      accent && 'outline-orange-9 outline-2 outline-offset-1'
    )}
  >
    {src ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        className="size-full object-cover"
      />
    ) : (
      initialOf(name)
    )}
  </span>
);

/**
 * 교무실 구성원 줄(시안 t-room.html:76 `.mrow`, FDD §5.7 `member-strip`, AC-67a).
 * 탭이 아니라 본문에 선생님 먼저, 이어서 학생. 가로로 밀어 보고, 못 보인 학생은 "+N 더 보기" 로 구성원 화면에 잇는다.
 * "오늘 냄/아직" 줄은 구성원 목록 응답에 값이 없어 그리지 않는다(백엔드 B-1).
 */
export const MemberStrip = ({
  studyRoomId,
  role,
  teacherName,
  memberCounts,
  enabled,
  actions,
  grid = false,
}: MemberStripProps) => {
  const teacherQuery = useGetTeacherNoteMembers({
    studyRoomId,
    page: 0,
    size: MEMBER_STRIP_LIMIT * 2,
    enabled: enabled && role === 'teacher',
  });
  const studentQuery = useGetStudentNoteMembers({
    studyRoomId,
    page: 0,
    size: MEMBER_STRIP_LIMIT * 2,
    enabled: enabled && role === 'student',
  });
  const query = role === 'teacher' ? teacherQuery : studentQuery;
  const stripStudents = pickStripStudents(
    transformMembersData(query.data?.data),
    MEMBER_STRIP_LIMIT,
    grid && role === 'teacher'
  );
  // 격자는 선생님 1 + 학생으로 8칸. 학생이 7명을 넘으면 학생 6명 + "+N" 칸.
  const gridLimit = memberCounts.student > 7 ? 6 : 7;
  const students = grid ? stripStudents.slice(0, gridLimit) : stripStudents;
  const hidden = hiddenStudentCount(memberCounts.student, students.length);

  return (
    <section
      id={OFFICE_MEMBERS_ANCHOR}
      tabIndex={-1} // 칩·오늘 할 운영에서 이 칸으로 올 때 초점이 온다.
      aria-label="구성원"
      aria-busy={query.isPending}
      data-testid="office-member-strip"
      className="office-card border-line-line1 rounded-card p-card-pad gap-content-gap flex scroll-mt-20 flex-col border bg-white"
    >
      <div className="gap-content-gap flex flex-wrap items-baseline">
        <h2
          className={
            grid
              ? 'font-headline2-heading text-text-main'
              : 'font-body1-heading text-text-main'
          }
        >
          구성원
        </h2>
        <small
          className={cn(
            'font-caption-normal text-gray-9 numeric-tabular',
            // 시안 t-room: 선생님 화면의 수는 제목 줄 오른쪽 끝.
            grid && role === 'teacher' && 'ml-auto'
          )}
        >
          선생님 {memberCounts.teacher} · 학생 {memberCounts.student}
        </small>
        {actions && !grid && <span className="ml-auto">{actions}</span>}
      </div>
      {query.isError ? (
        <div className="gap-content-gap flex items-center">
          <p className="font-body2-normal text-gray-9">
            구성원을 불러오지 못했어요
          </p>
          <Button
            variant="outlined"
            size="compact"
            onClick={() => query.refetch()}
          >
            다시 불러오기
          </Button>
        </div>
      ) : (
        <ul
          className={
            grid
              ? 'gap-content-gap grid grid-cols-4'
              : 'gap-content-gap flex overflow-x-auto pb-1'
          }
        >
          <li
            data-testid="member-strip-teacher"
            className={cn(
              'gap-content-gap flex flex-none flex-col items-center text-center',
              !grid && 'min-w-18'
            )}
          >
            <Avatar
              name={teacherName ?? '선생님'}
              accent
            />
            <b className="font-caption-heading text-text-main">
              {teacherName ?? '선생님'}
            </b>
            <small className="font-caption-heading bg-orange-1 text-orange-11 rounded-pill px-2">
              선생님
            </small>
          </li>
          {students.length === 0 && !query.isPending && (
            <li
              data-testid="member-strip-empty"
              className={cn(
                'font-body2-normal text-gray-9 flex items-center',
                grid && 'col-span-3'
              )}
            >
              {grid && role === 'student'
                ? '아직 학생이 없어요 · 선생님과 나, 둘이 먼저 시작해요'
                : '아직 학생이 없어요'}
            </li>
          )}
          {students.map((student) => {
            const body = (
              <>
                <Avatar
                  name={student.name}
                  src={student.avatarSrc}
                />
                <b className="font-caption-heading text-text-main">
                  {student.name}
                </b>
                {memberStatusLabel(student, role) && (
                  <small
                    data-testid="member-strip-status"
                    className={cn(
                      'font-caption-normal',
                      student.submittedToday ? 'text-green-700' : 'text-gray-9'
                    )}
                  >
                    {memberStatusLabel(student, role)}
                  </small>
                )}
              </>
            );
            const cls = cn(
              'gap-content-gap flex flex-none flex-col items-center text-center',
              !grid && 'min-w-18'
            );
            return (
              <li
                key={student.id}
                data-testid="member-strip-student"
                className={role === 'teacher' ? 'flex-none' : cls}
              >
                {role === 'teacher' ? (
                  <Link
                    href={`/dashboard/teacher/students/${student.id}`}
                    data-testid="member-strip-student-link"
                    className={cn(cls, 'min-h-touch-min')}
                  >
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
          {hidden > 0 && (
            <li className={cn('flex-none', !grid && 'min-w-18')}>
              <Link
                href={PRIVATE.ROOM.MEMBERS(studyRoomId)}
                data-testid="member-strip-more"
                className="gap-content-gap flex flex-col items-center text-center"
              >
                <span
                  aria-hidden
                  className="border-line-line1 text-gray-9 font-caption-heading flex size-11 items-center justify-center rounded-full border border-dashed bg-white"
                >
                  +{hidden}
                </span>
                <b className="font-caption-heading text-text-main">더 보기</b>
              </Link>
            </li>
          )}
        </ul>
      )}
      {actions && grid && (
        <div
          data-testid="member-strip-actions"
          className="border-line-line1 flex justify-end border-t pt-3"
        >
          {actions}
        </div>
      )}
    </section>
  );
};
