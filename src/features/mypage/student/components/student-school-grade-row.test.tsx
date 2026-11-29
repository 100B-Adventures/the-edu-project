import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StudentSchoolGradeRow } from './student-school-grade-row';

const mocks = vi.hoisted(() => ({
  basicInfo: vi.fn(),
  update: vi.fn(),
}));

vi.mock('@/features/mypage/common/hooks/student/use-basic-info', () => ({
  useStudentBasicInfo: mocks.basicInfo,
  useUpdateStudentBasicInfo: () => ({
    mutate: mocks.update,
    isPending: false,
    isError: false,
  }),
}));

const profile = {
  name: '김서준',
  email: 'student@example.com',
  profileImageUrl: null,
  isProfilePublic: true,
  learningGoal: '오답 5개 다시 풀기',
  schoolName: '경기고',
  schoolLevel: 'HIGH' as const,
  currentGrade: 1,
  role: 'ROLE_STUDENT' as const,
  profilePublicKorean: '공개' as const,
};

describe('S13 학교·학년 계정 행', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.basicInfo.mockReturnValue({
      data: profile,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
  });

  it('실제 학교·학년을 표시하고 학교 저장 때 기존 프로필 값을 보존한다', async () => {
    const user = userEvent.setup();
    render(<StudentSchoolGradeRow />);

    expect(screen.getByText('경기고 · 고1')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '학교·학년 수정' }));
    await user.clear(screen.getByRole('textbox', { name: '학교 이름' }));
    await user.type(
      screen.getByRole('textbox', { name: '학교 이름' }),
      '서울고'
    );
    await user.click(screen.getByRole('button', { name: '저장' }));

    expect(mocks.update).toHaveBeenCalledWith(
      {
        name: '김서준',
        isProfilePublic: true,
        learningGoal: '오답 5개 다시 풀기',
        schoolName: '서울고',
        schoolLevel: 'HIGH',
        currentGrade: 1,
      },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  it('서버 값이 모두 null이면 미등록으로 표시한다', () => {
    mocks.basicInfo.mockReturnValue({
      data: {
        ...profile,
        schoolName: null,
        schoolLevel: null,
        currentGrade: null,
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    render(<StudentSchoolGradeRow />);

    expect(screen.getByText('미등록')).toBeVisible();
  });
});
