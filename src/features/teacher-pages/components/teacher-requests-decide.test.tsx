import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TeacherRequestsPage } from './teacher-requests-page';

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  answer: vi.fn(),
}));

vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({
    data: [{ id: 7, name: '1:1 방' }],
  }),
}));
vi.mock('@/features/study-rooms/hooks/use-invitation-query', () => ({
  useInvitationQuery: () => ({ data: undefined, isPending: false }),
}));
vi.mock('@/features/study-rooms/hooks/use-toggle-invitation', () => ({
  useToggleInvitation: () => ({ mutate: vi.fn(), isPending: false }),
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
    fireEvent.click(
      await screen.findByRole('button', { name: '승인하고 방 열기' })
    );
    expect(screen.getByText(/먼저 골라 주세요/)).toBeVisible();
    expect(mocks.answer).not.toHaveBeenCalled();
  });

  it('T-TP-DEC-1b 예·아니요는 알약 버튼 한 쌍이고 고르면 눌린 상태가 되며, 초대 코드 신청에는 태그가 붙는다', async () => {
    mocks.list.mockResolvedValue([{ ...row, viaInvite: true }]);
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    expect(screen.getByTestId('request-invite-tag')).toHaveTextContent(
      '초대 코드'
    );
    const yes = screen.getByRole('button', { name: '예, 수업 중' });
    const no = screen.getByRole('button', { name: '아니요, 새 학생' });
    expect(yes).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(no);
    expect(no).toHaveAttribute('aria-pressed', 'true');
    expect(yes).toHaveAttribute('aria-pressed', 'false');
  });

  it('T-TP-DEC-2 예를 고르고 수락하면 existingStudent=true 로 저장하고 카드가 사라진다', async () => {
    mocks.answer.mockResolvedValue('OK');
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    fireEvent.click(screen.getByRole('button', { name: '예, 수업 중' }));
    fireEvent.click(screen.getByRole('button', { name: '승인하고 방 열기' }));
    await waitFor(() =>
      expect(mocks.answer).toHaveBeenCalledWith(5, true, true, undefined)
    );
    await waitFor(() => expect(screen.queryByText('서연')).toBeNull());
  });

  it('T-TP-DEC-2b 승인하면 신청 줄이 사라지고 "스터디룸 가기" 가 그 방의 수업노트로 이어진다 (M73)', async () => {
    mocks.answer.mockResolvedValue('OK');
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    fireEvent.click(screen.getByRole('button', { name: '예, 수업 중' }));
    fireEvent.click(screen.getByRole('button', { name: '승인하고 방 열기' }));
    const link = await screen.findByRole('link', { name: '스터디룸 가기' });
    expect(link).toHaveAttribute('href', '/study-rooms/7/lesson');
    expect(screen.getByTestId('teacher-requests-approved')).toHaveTextContent(
      '서연 학생의 1:1 스터디룸이 열렸어요'
    );
  });

  it('T-TP-DEC-3 저장에 실패하면 카드가 남고 다시 누르라고 알린다', async () => {
    mocks.answer.mockResolvedValue('FAILED');
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    fireEvent.click(screen.getByRole('button', { name: '아니요, 새 학생' }));
    fireEvent.click(screen.getByRole('button', { name: '거절' }));
    fireEvent.click(screen.getByRole('button', { name: '일정이 안 맞아요' }));
    fireEvent.click(screen.getByRole('button', { name: '거절 보내기' }));
    expect(
      await screen.findByText('저장하지 못했어요. 다시 눌러 주세요')
    ).toBeVisible();
    expect(screen.getByText('서연')).toBeVisible();
  });

  it('T-TP-DEC-4 줄을 누르면 접히고 다시 누르면 펴진다. 신청이 있으면 "새 1:1 신청이 없어요" 는 없다', async () => {
    renderWithProviders(<TeacherRequestsPage />);
    const header = await screen.findByRole('button', { name: /서연/ });
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByText('새 1:1 신청이 없어요')).toBeNull();
    fireEvent.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('button', { name: '승인하고 방 열기' })
    ).toBeNull();
  });

  it('T-TP-DEC-5 거절은 사유를 골라 보내면 그 사유와 함께 저장한다', async () => {
    mocks.answer.mockResolvedValue('OK');
    renderWithProviders(<TeacherRequestsPage />);
    await screen.findByText('서연');
    fireEvent.click(screen.getByRole('button', { name: '아니요, 새 학생' }));
    fireEvent.click(screen.getByRole('button', { name: '거절' }));
    fireEvent.click(screen.getByRole('button', { name: '지금 정원이 찼어요' }));
    fireEvent.click(screen.getByRole('button', { name: '거절 보내기' }));
    await waitFor(() =>
      expect(mocks.answer).toHaveBeenCalledWith(
        5,
        false,
        false,
        '지금 정원이 찼어요'
      )
    );
  });
});
