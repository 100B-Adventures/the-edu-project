import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExamAttemptClient } from './exam-attempt-client';

vi.mock('@/features/exam/components/exam-analysis-card', () => ({
  ExamAnalysisCard: () => null,
}));
vi.mock('@/features/exam/hooks/use-exam-mutation', () => ({
  useSubmitExamAttempt: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/exam/hooks/use-exam-query', () => ({
  useExamAnalysisQuery: () => ({}),
  useExamAttemptQuery: () => ({
    isPending: false,
    data: {
      title: '중간고사',
      status: 'IN_PROGRESS',
      examType: 'SCHOOL',
      totalQuestions: 2,
      questions: [
        { questionNo: 1, prompt: '1번 문제' },
        { questionNo: 2, prompt: '2번 문제' },
      ],
    },
  }),
}));

describe('P-02 시험 답 보존', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('[P-02 거절] 화면이 새로 만들어져도 적은 답이 남는다', () => {
    const first = render(<ExamAttemptClient attemptId={5} />);
    fireEvent.change(screen.getByLabelText('1번 주관식 답'), {
      target: { value: '42' },
    });
    first.unmount();

    render(<ExamAttemptClient attemptId={5} />);
    expect(screen.getByLabelText('1번 주관식 답')).toHaveValue('42');
  });
});
