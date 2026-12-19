import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StudentTurnStrip } from './student-turn-strip';

const hw = {
  id: 9,
  title: '미분 과제',
  deadline: '2026-12-20T23:59:00',
  deadlineLabel: 'TODAY' as const,
  dday: 0,
};

describe('StudentTurnStrip (시험 항목 AC-89c, 내 차례 줄)', () => {
  it('과제가 있으면 첫 과제로 가는 주 버튼 "과제 이어 풀기" 가 하나 있다', () => {
    render(
      <StudentTurnStrip
        studyRoomId={5}
        homework={[hw]}
        homeworkReady
        lectureHref="/courses/3/learn"
      />
    );
    const primary = screen.getByTestId('student-turn-primary');
    expect(primary.textContent).toBe('과제 이어 풀기');
    expect(primary.getAttribute('href')).toContain('/study-rooms/5/homework/9');
    expect(screen.getByTestId('student-turn-lecture')).toBeTruthy();
    expect(screen.getByTestId('student-turn-qna').getAttribute('href')).toBe(
      '/study-rooms/5/qna'
    );
  });

  it('과제도 강의도 없으면 빈 줄과 "오늘 할 일 보기" 로 간다', () => {
    render(
      <StudentTurnStrip
        studyRoomId={5}
        homework={[]}
        homeworkReady
        lectureHref={null}
      />
    );
    expect(screen.getByTestId('student-turn-empty')).toBeTruthy();
    expect(screen.getByTestId('student-turn-primary').textContent).toBe(
      '오늘 할 일 보기'
    );
  });
});
