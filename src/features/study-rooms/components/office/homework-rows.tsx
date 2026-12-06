'use client';

import { useState } from 'react';

import Link from 'next/link';

import { HOMEWORK_SUBMIT_STATUS_LABEL } from '@/entities/homework/core';
import type {
  StudentHomeworkItem,
  TeacherHomeworkItem,
} from '@/entities/homework/types';
import { HomeworkDropdown } from '@/features/homework/components/dropdown';
import { Skeleton } from '@/shared/components/loading';
import { EmptyState } from '@/shared/components/ui/empty-state';
import { cn } from '@/shared/lib';
import { CalendarCheck } from 'lucide-react';

import { formatDeadline } from './upcoming-homework-model';

type HomeworkRowsProps = {
  studyRoomId: number;
  isPending: boolean;
} & (
  | { role: 'teacher'; items: TeacherHomeworkItem[]; onRefresh: () => void }
  | { role: 'student'; items: StudentHomeworkItem[] }
);

/**
 * 교무실 과제 탭(시안 t-room.html `.lec` 과제 행): 왼쪽 16:9 칸, 가운데 제목과 마감, 오른쪽 알약(학생 = 제출 상태, 선생님 = 제출 n/N).
 * 줄을 누르면 과제 상세(제출 화면). 선생님 줄의 수정·삭제 메뉴는 그대로 둔다.
 */
export const HomeworkRows = (props: HomeworkRowsProps) => {
  const { studyRoomId, isPending } = props;
  const [openMenu, setOpenMenu] = useState(0);

  if (isPending) {
    return (
      <section
        aria-label="과제 목록"
        aria-busy="true"
        data-testid="homework-rows-loading"
        className="border-line-line1 rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
      >
        <Skeleton.Block className="h-20 w-full" />
        <Skeleton.Block className="h-20 w-full" />
      </section>
    );
  }

  if (props.items.length === 0) {
    return (
      <EmptyState
        aria-label="과제 목록"
        data-testid="homework-rows-empty"
        title="아직 등록한 과제가 없어요"
        description={
          props.role === 'teacher'
            ? '위 버튼으로 첫 과제를 내 보세요.'
            : '선생님이 과제를 올리면 여기에서 확인하고 제출할 수 있어요.'
        }
        icon={<CalendarCheck aria-hidden />}
      />
    );
  }

  return (
    <ul
      aria-label="과제 목록"
      data-testid="homework-rows"
      className="border-line-line1 rounded-card overflow-hidden border bg-white"
    >
      {props.items.map((item, index) => {
        const deadline = formatDeadline(item.deadline);
        const pill =
          props.role === 'teacher'
            ? `제출 ${(item as TeacherHomeworkItem).submittedCount}/${(item as TeacherHomeworkItem).totalStudentCount}`
            : HOMEWORK_SUBMIT_STATUS_LABEL[
                (item as StudentHomeworkItem).status
              ];
        const notYet =
          props.role === 'student' &&
          (item as StudentHomeworkItem).status === 'NOT_SUBMIT';
        return (
          <li
            key={item.id}
            className={cn(
              'gap-block-gap px-card-pad py-content-gap hover:bg-gray-1 flex items-center',
              index > 0 && 'border-line-line1 border-t'
            )}
          >
            <Link
              href={`/study-rooms/${studyRoomId}/homework/${item.id}`}
              data-testid="homework-list-item"
              className="gap-block-gap flex min-w-0 flex-1 items-center"
            >
              <span
                aria-hidden
                className="rounded-card text-gray-9 bg-gray-2 shell:w-40 flex aspect-video w-28 shrink-0 items-center justify-center"
              >
                <CalendarCheck className="size-8" />
              </span>
              <span className="min-w-0 flex-1">
                <b
                  data-testid="homework-list-title"
                  className="font-body1-heading text-text-main block truncate"
                >
                  {item.title}
                </b>
                {deadline && (
                  <small className="font-caption-normal text-gray-9 block">
                    마감 {deadline}
                  </small>
                )}
              </span>
              <span
                data-testid="student-check-submit"
                className={cn(
                  'font-caption-heading rounded-button shrink-0 border px-2 py-1',
                  notYet
                    ? 'border-orange-3 text-orange-11 bg-orange-1'
                    : 'border-line-line1 text-text-main bg-white'
                )}
              >
                {pill}
              </span>
            </Link>
            {props.role === 'teacher' && (
              <HomeworkDropdown
                open={openMenu}
                handleOpen={(id) => setOpenMenu(openMenu === id ? 0 : id)}
                item={item as TeacherHomeworkItem}
                studyRoomId={studyRoomId}
                onRefresh={props.onRefresh}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
};
