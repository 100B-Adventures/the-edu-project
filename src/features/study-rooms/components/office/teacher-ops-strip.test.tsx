import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TeacherOpsStrip } from './teacher-ops-strip';

vi.mock('./teacher-ops-previews', () => ({
  LatestLectureRow: () => null,
  PendingQuestionList: () => <ul data-testid="ops-pending-questions" />,
}));

describe('선생님 교무실 오늘 할 운영 (3.1.9 t-room)', () => {
  it('T-OPS-1 답 대기 질문 수를 제목에 쓰고 각 칸이 해당 탭으로 간다', () => {
    render(
      <TeacherOpsStrip
        studyRoomId={760}
        pendingQuestions={3}
        lectureCount={12}
        upcomingHomework={[
          {
            id: 1,
            title: '등차수열 5문제',
            deadline: '2026-12-10T23:59:00',
            deadlineLabel: 'UPCOMING',
            dday: 3,
          },
        ]}
        courseQuery="?course=5"
      />
    );
    expect(screen.getByText('답해야 할 질문 3')).toBeTruthy();
    expect(screen.getByText('강의 12개')).toBeTruthy();
    expect(screen.getByText(/등차수열 5문제/)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: '새 과제 만들기' }).getAttribute('href')
    ).toBe('/study-rooms/760/homework/new');
    expect(
      screen.getByRole('link', { name: '공지 쓰기' }).getAttribute('href')
    ).toBe('/study-rooms/760/notice?course=5');
    expect(
      screen
        .getByRole('link', { name: '미제출 학생 보기' })
        .getAttribute('href')
    ).toBe('/study-rooms/760/homework?course=5');
  });

  it('T-OPS-2 답 대기 질문이 0 이면 숫자를 만들어 붙이지 않는다', () => {
    render(
      <TeacherOpsStrip
        studyRoomId={760}
        pendingQuestions={0}
        courseQuery=""
      />
    );
    expect(screen.getByText('답해야 할 질문')).toBeTruthy();
  });

  it('T-OPS-3 두 열 격자에서는 공지 칸을 빼고(오른쪽 칸 몫) 나머지 세 칸은 그대로 둔다', () => {
    render(
      <TeacherOpsStrip
        studyRoomId={760}
        pendingQuestions={1}
        courseQuery=""
        withNotice={false}
      />
    );
    expect(screen.queryByRole('link', { name: '공지 쓰기' })).toBeNull();
    expect(screen.getByRole('link', { name: '강의 관리' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '질문 보기' })).toBeTruthy();
  });

  it('T-OPS-5 과제를 다시 읽다 실패하면 머리에 옛 마감일을 두지 않는다', () => {
    render(
      <TeacherOpsStrip
        studyRoomId={760}
        pendingQuestions={0}
        courseQuery=""
        withNotice={false}
        homeworkStatus="error"
        upcomingHomework={[
          {
            id: 1,
            title: '과제',
            deadline: '2026-12-10T23:59:00',
            deadlineLabel: 'UPCOMING',
            dday: 3,
          },
        ]}
      />
    );
    expect(screen.queryByText(/마감$/)).toBeNull();
  });

  it('T-OPS-4 과제를 읽는 중·실패는 "없어요" 와 나누고 다시 불러온다', () => {
    const retry = vi.fn();
    const props = {
      studyRoomId: 760,
      pendingQuestions: 0,
      courseQuery: '',
      withNotice: false,
      onRetryHomework: retry,
    };
    const view = render(
      <TeacherOpsStrip
        {...props}
        homeworkStatus="loading"
      />
    );
    expect(screen.getByText('불러오는 중이에요')).toBeTruthy();
    expect(screen.queryByText('다가오는 과제가 없어요')).toBeNull();
    view.rerender(
      <TeacherOpsStrip
        {...props}
        homeworkStatus="error"
      />
    );
    expect(screen.queryByText('다가오는 과제가 없어요')).toBeNull();
    screen.getByRole('button', { name: '다시 불러오기' }).click();
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
