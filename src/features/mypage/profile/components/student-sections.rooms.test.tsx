import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import StudentSections from './student-sections';

// 초대장의 "내 수업 보기"로 온 사람(#my-rooms)을 수업 목록 칸으로 내리는 일.
const mocks = vi.hoisted(() => ({ loading: false, scroll: vi.fn() }));
const query = () => ({
  data: undefined,
  isLoading: mocks.loading,
  isError: false,
  refetch: vi.fn(),
});
vi.mock('@/features/mypage/profile/hooks/student/use-report', () => ({
  useStudentReport: () => query(),
}));
vi.mock('@/features/mypage/profile/hooks/student/use-qna', () => ({
  useStudentQna: () => query(),
}));
vi.mock('@/features/mypage/profile/hooks/student/use-teaching-notes', () => ({
  useStudentTeachingNotes: () => query(),
}));
vi.mock('@/features/mypage/profile/hooks/student/use-study-rooms', () => ({
  useStudentStudyRooms: () => ({ ...query(), data: [] }),
}));
vi.mock(
  '@/features/profile/components/student/activity-report-section',
  () => ({
    default: () => null,
  })
);
vi.mock('@/features/profile/components/student/qna-section', () => ({
  default: () => null,
}));
vi.mock('@/features/profile/components/student/teaching-note-section', () => ({
  default: () => null,
}));
vi.mock('@/features/profile/components/student/studyroom-section', () => ({
  default: () => null,
}));

beforeEach(() => {
  mocks.loading = false;
  mocks.scroll.mockClear();
  Element.prototype.scrollIntoView = mocks.scroll;
  window.history.replaceState(null, '', '/mypage?tab=profile#my-rooms');
});

const title = () => screen.getByRole('heading', { name: '참여한 스터디룸' });

describe('내 수업 보기로 온 마이페이지', () => {
  it('POL2-01 한 번 수업 목록으로 내리고 그 제목으로 초점을 옮긴다', () => {
    render(<StudentSections />);

    expect(mocks.scroll).toHaveBeenCalledTimes(1);
    expect(title()).toHaveFocus();
  });

  it('POL2-01 다시 조회하는 동안과 뒤에는 내리지 않는다', () => {
    const view = render(<StudentSections />);
    mocks.loading = true;
    view.rerender(<StudentSections />);
    mocks.loading = false;
    view.rerender(<StudentSections />);

    expect(mocks.scroll).toHaveBeenCalledTimes(1);
  });

  it('POL2-01 거절: 표시 없이 온 화면은 내리지 않는다', () => {
    window.history.replaceState(null, '', '/mypage?tab=profile');
    render(<StudentSections />);

    expect(mocks.scroll).not.toHaveBeenCalled();
    expect(title()).not.toHaveFocus();
  });
});
