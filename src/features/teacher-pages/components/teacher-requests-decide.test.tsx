import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TeacherRequestsPage } from './teacher-requests-page';

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  answer: vi.fn(),
}));

vi.mock('@/features/mvp-h-slice3/api/backend-extras', () => ({
  backendExtras: {
    teacherLessonRequests: mocks.list,
    answerLessonRequest: mocks.answer,
  },
}));

const row = {
  id: 5,
  studentName: '서연',
  teacherName: '',
  message: '수학 개념이 막혀요',
  preferredTime: '평일 저녁',
  status: 'PENDING',
  declineReason: null,
};

describe('선생님 홈 1:1 신청 처리 (PRD 3.1.9 AC-88g)', () => {
  beforeEach(() => {
    mocks.list.mockResolvedValue([row]);
    mocks.answer.mockReset();
  });

  it('T-TP-DEC-1 "지금 수업하는 학생인가요" 를 안 고르고 수락하면 저장하지 않고 고를 칸을 가리킨다', async () => {
    renderWithProviders(<TeacherRequestsPage />);
    fireEvent.click(await screen.findByRole('button', { name: '수락' }));
    expect(
      screen.getByText('지금 수업하는 학생인지 먼저 골라 주세요')
    ).toBeVisible();
    expect(mocks.answer).not.toHaveBeenCalled();
  });

  it('T-TP-DEC-2 예를 고르고 수락하면 existingStudent=true 로 저장하고 카드가 사라진다', async () => {
    mocks.answer.mockResolvedValue('OK');
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    fireEvent.click(screen.getByLabelText('예'));
    fireEvent.click(screen.getByRole('button', { name: '수락' }));
    await waitFor(() =>
      expect(mocks.answer).toHaveBeenCalledWith(5, true, true)
    );
    await waitFor(() => expect(screen.queryByText('서연')).toBeNull());
  });

  it('T-TP-DEC-3 저장에 실패하면 카드가 남고 다시 누르라고 알린다', async () => {
    mocks.answer.mockResolvedValue('FAILED');
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    fireEvent.click(screen.getByLabelText('아니오'));
    fireEvent.click(screen.getByRole('button', { name: '거절' }));
    expect(
      await screen.findByText('저장하지 못했어요. 다시 눌러 주세요')
    ).toBeVisible();
    expect(screen.getByText('서연')).toBeVisible();
  });
});
