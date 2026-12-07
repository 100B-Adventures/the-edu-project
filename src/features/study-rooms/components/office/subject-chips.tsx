import Link from 'next/link';

import type { RoomLecture } from '@/entities/shell';
import { cn } from '@/shared/lib';

/** 강의 목록에서 강좌(과목) 이름을 처음 나온 순서대로 중복 없이 뽑는다. */
export const pickSubjects = (lectures: readonly RoomLecture[]) => {
  const seen = new Map<number, string>();
  lectures.forEach((lecture) => {
    if (!seen.has(lecture.courseId)) {
      seen.set(lecture.courseId, lecture.courseTitle ?? '강의');
    }
  });
  return Array.from(seen, ([courseId, title]) => ({ courseId, title }));
};

type SubjectChipsProps = {
  studyRoomId: number;
  /** 지금 보는 탭(note·homework·notice·qna). 칩을 눌러도 그 탭에 머문다. 기본은 강의 탭. */
  segment?: string;
  subjects: readonly { courseId: number; title: string }[];
  /** 고른 강좌. 없으면 첫 칩. */
  selectedCourseId?: number;
  className?: string;
};

/**
 * 교무실 과목 칩(시안 t-room.html `.sj`). 칩은 이 방 강좌 이름이고, 누르면 강의 목록이 그 강좌만 남는다.
 * 고른 강좌는 주소의 course 값이 정한다.
 */
export const SubjectChips = ({
  studyRoomId,
  segment = 'note',
  subjects,
  selectedCourseId,
  className,
}: SubjectChipsProps) => {
  if (subjects.length === 0) return null;
  const current = selectedCourseId ?? subjects[0]!.courseId;
  return (
    <nav
      aria-label="과목"
      data-testid="subject-chips"
      className={cn('gap-inline-gap flex overflow-x-auto', className)}
    >
      {subjects.map((subject) => (
        <Link
          key={subject.courseId}
          href={`/study-rooms/${studyRoomId}/${segment}?course=${subject.courseId}`}
          aria-current={subject.courseId === current ? 'true' : undefined}
          className={cn(
            'rounded-pill min-h-touch-min font-body2-heading flex max-w-60 shrink-0 items-center border px-4',
            subject.courseId === current
              ? 'bg-text-main border-text-main text-white'
              : 'border-line-line1 text-text-main bg-white'
          )}
        >
          <span className="truncate">{subject.title}</span>
        </Link>
      ))}
    </nav>
  );
};
