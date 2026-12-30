'use client';

import Link from 'next/link';

import {
  useMarkStudentHomeworkDone,
  useUnmarkStudentHomeworkDone,
} from '@/features/homework/hooks/student/useStudentHomeworkMutations';
import { useGetStudentHomeworkList } from '@/features/homework/hooks/student/useStudentHomeworkQuries';
import { Skeleton } from '@/shared/components/loading';
import { Button, showBottomToast } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { Check } from 'lucide-react';

import { LessonSideBox } from './lesson-side-box';

const HOMEWORK_PAGEABLE = {
  page: 0,
  size: 20,
  sortKey: 'DEADLINE_IMMINENT',
} as const;

const homeworkDue = (item: object) => {
  const dday = (item as { dday?: number }).dday;
  if (typeof dday !== 'number') return '해야 해요';
  return dday === 0 ? '오늘' : dday > 0 ? `D-${dday}` : `D+${Math.abs(dday)}`;
};

/** 이번 주 과제 체크리스트(시안 t-lesson.html `.hwl`). */
export const LessonHomeworkCard = ({
  studyRoomId,
}: {
  studyRoomId: number;
}) => {
  const homeworks = useGetStudentHomeworkList(studyRoomId, HOMEWORK_PAGEABLE);
  const markDone = useMarkStudentHomeworkDone();
  const unmarkDone = useUnmarkStudentHomeworkDone();
  const items = (homeworks.data?.content ?? []).slice(0, 5);
  const doneCount = items.filter((item) => item.status !== 'NOT_SUBMIT').length;

  const handleMarkDone = async (homeworkId: number) => {
    try {
      await markDone.mutateAsync({ studyRoomId, homeworkId });
      showBottomToast('과제 완료로 표시했어요 · 선생님 화면에 보여요');
    } catch {
      showBottomToast('완료로 표시하지 못했어요. 다시 눌러 주세요.');
    }
  };

  /** 체크를 다시 누르면 완료 표시를 푼다. 글을 낸 과제·피드백이 있는 과제는 서버가 거절한다(409). */
  const handleUnmarkDone = async (homeworkId: number) => {
    try {
      await unmarkDone.mutateAsync({ studyRoomId, homeworkId });
      showBottomToast('완료 표시를 풀었어요');
    } catch {
      showBottomToast(
        '글을 낸 과제나 피드백이 있는 과제는 체크를 풀 수 없어요.'
      );
    }
  };

  return (
    <LessonSideBox
      title="이번 주 과제"
      aside="선생님이 올림"
      trailing={
        items.length > 0 ? `${doneCount}/${items.length} 완료` : undefined
      }
      testId="lesson-homework"
    >
      {homeworks.isPending ? (
        <Skeleton.Block className="h-16 w-full" />
      ) : items.length === 0 ? (
        <p className="font-body2-normal text-gray-9">올라온 과제가 없어요.</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((item) => {
            const done = item.status !== 'NOT_SUBMIT';
            return (
              <li
                key={item.id}
                className="border-line-line1 gap-content-gap min-h-touch-min flex items-center border-t first:border-t-0"
              >
                <Button
                  type="button"
                  variant="unstyled"
                  role="checkbox"
                  aria-checked={done}
                  aria-label={
                    done
                      ? `${item.title} 완료 표시 풀기`
                      : `${item.title} 완료로 표시`
                  }
                  data-testid={`lesson-homework-check-${item.id}`}
                  disabled={markDone.isPending || unmarkDone.isPending}
                  onClick={() =>
                    void (done
                      ? handleUnmarkDone(item.id)
                      : handleMarkDone(item.id))
                  }
                  className="min-h-touch-min min-w-touch-min -mx-2 flex shrink-0 cursor-pointer items-center justify-center"
                >
                  <span
                    aria-hidden
                    data-testid="lesson-homework-box"
                    className={cn(
                      'lesson-check flex size-6 items-center justify-center border-2',
                      done
                        ? 'bg-orange-9 border-orange-9 text-white'
                        : 'border-gray-5'
                    )}
                  >
                    {done && <Check className="size-3.5" />}
                  </span>
                </Button>
                <Link
                  href={PRIVATE.HOMEWORK.DETAIL(studyRoomId, item.id)}
                  className={cn(
                    'font-body2-heading min-h-touch-min flex min-w-0 flex-1 items-center truncate',
                    done ? 'text-gray-9 line-through' : 'text-text-main'
                  )}
                >
                  {item.title}
                </Link>
                <em
                  className={cn(
                    'font-caption-heading rounded-button shrink-0 border px-2 py-0.5 not-italic',
                    done
                      ? 'border-system-success text-system-success-text'
                      : 'border-orange-4 text-orange-10'
                  )}
                >
                  {done ? '완료' : homeworkDue(item)}
                </em>
              </li>
            );
          })}
        </ul>
      )}
    </LessonSideBox>
  );
};
