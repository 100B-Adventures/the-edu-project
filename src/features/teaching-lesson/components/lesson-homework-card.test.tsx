import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LessonHomeworkCard } from './lesson-homework-card';

const list = vi.fn();
vi.mock('@/features/homework/hooks/student/useStudentHomeworkQuries', () => ({
  useGetStudentHomeworkList: (...args: unknown[]) => {
    list(...args);
    return { data: { content: [] }, isPending: false };
  },
}));
vi.mock(
  '@/features/homework/hooks/student/useStudentHomeworkMutations',
  () => ({
    useMarkStudentHomeworkDone: () => ({ isPending: false }),
    useUnmarkStudentHomeworkDone: () => ({ isPending: false }),
  })
);

describe('LessonHomeworkCard (t.lesson 이번 주 과제)', () => {
  it('T-HW-SORT-1 마감 임박순으로 받는다(최근 마감순은 지난 과제가 앞을 채운다)', () => {
    render(<LessonHomeworkCard studyRoomId={4} />);
    expect(list).toHaveBeenCalledWith(4, {
      page: 0,
      size: 20,
      sortKey: 'DEADLINE_IMMINENT',
    });
  });
});
