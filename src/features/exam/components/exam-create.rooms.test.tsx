import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { ExamCreate } from './exam-create';

const LONG_NAME = '[QA/비운영][QA_RUN_PROGRAM58_20261128_2148] 58일 검증방';
// 선생님 수업 목록은 (수업, 학생)마다 한 줄이다. 41 은 학생 셋, 11 번 학생은 두 수업을 듣는다.
const row = (
  id: number,
  name: string,
  studentId: number,
  enrollmentStatus = 'OPERATING'
) => ({
  id,
  name,
  enrollmentStatus,
  studentId,
  studentName: `학생${studentId}`,
});
vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({
    data: [
      row(40, '종료한 수업', 15, 'CLOSED'),
      row(41, '고2 대수', 11),
      row(41, '고2 대수', 12),
      row(42, LONG_NAME, 11),
      row(41, '고2 대수', 13),
      row(42, LONG_NAME, 14),
    ],
  }),
}));
vi.mock('@/features/exam/hooks/use-exam-mutation', () => ({
  useCreateExam: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useAssignExam: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));
vi.mock('@/features/exam/hooks/use-exam-query', () => ({
  useQuestionBankQuery: () => ({ data: { content: [], totalElements: 12 } }),
}));
vi.mock('./question-bank-picker', () => ({ QuestionBankPicker: () => null }));
vi.mock('./tree-node-picker', () => ({ TreeNodePicker: () => null }));

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.scrollIntoView = () => {};
});

describe('어느 수업에 낼까요', () => {
  it('학생이 여럿이어도 수업은 한 번씩만 나온다', async () => {
    const user = userEvent.setup();
    render(<ExamCreate />);
    const trigger = screen.getByTestId('teacher-exam-room');

    expect(trigger.textContent).toBe('고2 대수');
    trigger.focus();
    await user.keyboard('{Enter}');

    expect(
      (await screen.findAllByRole('option')).map((o) => o.textContent)
    ).toEqual(['고2 대수', LONG_NAME]);
  });

  it('긴 수업 이름이 다음 줄과 겹치지 않게 옵션이 늘어난다', async () => {
    const user = userEvent.setup();
    render(<ExamCreate />);
    screen.getByTestId('teacher-exam-room').focus();
    await user.keyboard('{Enter}');

    const option = await screen.findByRole('option', { name: LONG_NAME });
    expect(option).toHaveClass('min-h-control-md');
    expect(option).not.toHaveClass('h-control-md');
  });
});

describe('시험 열기의 거르개', () => {
  it('고른 값 앞에 무엇인지 함께 보이고 낭독 이름도 그 글로 시작한다', () => {
    render(<ExamCreate />);
    for (const [testId, text] of [
      ['exam-subject-filter', '과목 수학'],
      ['exam-grade-filter', '고2'],
      ['exam-difficulty-filter', '난이도 중'],
    ] as const) {
      const trigger = screen.getByTestId(testId);
      expect(trigger.textContent).toBe(text);
      expect(trigger.getAttribute('aria-label')).toMatch(
        new RegExp(`^${text}`)
      );
    }
  });

  it('문항 수는 서버가 준 지금 조건의 개수다', () => {
    render(<ExamCreate />);
    expect(screen.getByText('지금 고른 조건 12문항')).toBeInTheDocument();
    expect(screen.queryByText(/276문항/)).not.toBeInTheDocument();
  });
});
