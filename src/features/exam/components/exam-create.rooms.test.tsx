import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { ExamCreate } from './exam-create';

const LONG_NAME = '[QA/비운영][QA_RUN_PROGRAM58_20261128_2148] 58일 검증방';
// 선생님 수업 목록은 (수업, 학생)마다 한 줄이다. 41 은 학생 셋, 11 번 학생은 두 수업을 듣는다.
const row = (id: number, name: string, studentId: number) => ({
  id,
  name,
  studentId,
  studentName: `학생${studentId}`,
});
vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({
    data: [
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
