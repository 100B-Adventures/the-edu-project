import { LessonPage } from '@/features/teaching-lesson/components/lesson-page';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from './helpers';

const mocks = vi.hoisted(() => ({
  markDone: vi.fn(),
  unmarkDone: vi.fn(),
  toast: vi.fn(),
  homeworks: vi.fn(),
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  push: vi.fn(),
  role: { role: 'ROLE_STUDENT' as string, isLoading: false },
}));

vi.mock('@/shared/api', () => ({
  api: { private: { get: mocks.get, put: mocks.put, post: mocks.post } },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, back: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/study-rooms/7/lesson',
  useSearchParams: () => new URLSearchParams(),
}));
// 학생 1:1 머리(lesson-student-header)가 로그인한 학생 이름을 세션에서 읽는다.
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: { name: '민서' }, status: 'authenticated' }),
}));
vi.mock('@/shared/hooks/use-role', () => ({ useRole: () => mocks.role }));
vi.mock('@/features/study-notes/hooks', () => ({
  useGetStudentNoteDetail: () => ({ isPending: false, data: { content: '' } }),
  useGetTeacherNoteDetail: () => ({
    isPending: false,
    data: {
      id: 7,
      resolvedContent: {
        content: JSON.stringify({
          type: 'doc',
          content: [
            { type: 'image', attrs: { src: 'https://img.example/a.png' } },
          ],
        }),
      },
      studentInfos: [{ studentId: 9, studentName: '민서', readAt: null }],
    },
  }),
  useGetTeacherNoteMembers: () => ({
    isPending: false,
    data: {
      data: {
        members: [
          {
            studentInfo: {
              id: 9,
              name: '민서',
              email: 'a@b.c',
              role: 'ROLE_STUDENT',
              joinDate: '2026-11-01',
              outDate: null,
              state: 'ACTIVE',
            },
          },
        ],
      },
    },
  }),
  useGetStudentNotesList: () => ({
    isPending: false,
    data: {
      content: [{ id: 7, title: '등차수열', taughtAt: '2026-11-20T10:00:00' }],
    },
  }),
  useGetTeacherNotesList: () => ({
    isPending: false,
    data: {
      content: [{ id: 7, title: '등차수열', taughtAt: '2026-11-20T10:00:00' }],
    },
  }),
}));
vi.mock('@/features/homework/hooks/student/useStudentHomeworkQuries', () => ({
  useGetStudentHomeworkList: () => mocks.homeworks(),
}));
vi.mock('@/features/homework/hooks/student/useStudentHomeworkMutations', () => ({
  useMarkStudentHomeworkDone: () => ({
    isPending: false,
    mutateAsync: mocks.markDone,
  }),
  useUnmarkStudentHomeworkDone: () => ({
    isPending: false,
    mutateAsync: mocks.unmarkDone,
  }),
}));
vi.mock('@/shared/components/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/ui')>()),
  showBottomToast: mocks.toast,
}));

vi.mock('@/features/homework/hooks/teacher/useTeacherHomeworkQuries', () => ({
  useGetTeacherHomeworkList: () => ({
    isPending: false,
    data: {
      content: [
        {
          id: 41,
          title: '등차수열 1~12번',
          dday: 2,
          submittedCount: 1,
          totalStudentCount: 2,
        },
      ],
    },
  }),
}));

const LESSON = {
  nextLesson: { at: '2026-11-25T19:00:00', minutes: 60, mode: '대면' },
  weekly: '화 목',
  teacherNote: '오답 먼저',
  myMemo: '질문 적기',
};

describe('G5 학생 이번 주 과제 체크 (시안 t-lesson 학생 · PRD 과제 체크는 homework 재사용)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.role.role = 'ROLE_STUDENT';
    mocks.homeworks.mockReturnValue({
      isPending: false,
      data: {
        content: [
          { id: 41, title: '등차수열 1~12번', status: 'NOT_SUBMIT' },
          { id: 42, title: '수열의 합', status: 'SUBMIT' },
        ],
      },
    });
    mocks.get.mockImplementation((url: string) => {
      if (url.endsWith('/lesson-info')) return Promise.resolve(LESSON);
      if (url.includes('/problems')) {
        return Promise.resolve({ teachingNoteId: 7, problems: [] });
      }
      return Promise.reject(new Error(`unmocked ${url}`));
    });
  });

  it('T-G5-HW-FE-1 안 낸 과제의 체크 칸을 누르면 완료로 표시 요청을 보내고 "선생님 화면에 보여요" 를 알린다', async () => {
    const user = userEvent.setup();
    mocks.markDone.mockResolvedValue(undefined);
    renderWithQuery(<LessonPage studyRoomId={4} />);
    expect(await screen.findByText('1/2 완료')).toBeInTheDocument();
    await user.click(screen.getByTestId('lesson-homework-check-41'));
    await waitFor(() =>
      expect(mocks.markDone).toHaveBeenCalledWith({
        studyRoomId: 4,
        homeworkId: 41,
      })
    );
    expect(mocks.toast).toHaveBeenCalledWith(
      '과제 완료로 표시했어요 · 선생님 화면에 보여요'
    );
  });

  it('T-G5-HW-FE-2 이미 낸 과제는 체크된 칸이고, 누르면 완료 표시를 푸는 요청을 보낸다(체크 토글)', async () => {
    const user = userEvent.setup();
    mocks.unmarkDone.mockResolvedValue(undefined);
    renderWithQuery(<LessonPage studyRoomId={4} />);
    await screen.findByText('1/2 완료');
    const check = screen.getByTestId('lesson-homework-check-42');
    expect(check).toHaveAttribute('aria-checked', 'true');
    await user.click(check);
    await waitFor(() =>
      expect(mocks.unmarkDone).toHaveBeenCalledWith({
        studyRoomId: 4,
        homeworkId: 42,
      })
    );
    expect(mocks.markDone).not.toHaveBeenCalled();
  });

  it('T-G5-HW-FE-4 거절: 글을 낸 과제라 서버가 해제를 거절하면 이유를 알린다', async () => {
    const user = userEvent.setup();
    mocks.unmarkDone.mockRejectedValue(new Error('409'));
    renderWithQuery(<LessonPage studyRoomId={4} />);
    await user.click(await screen.findByTestId('lesson-homework-check-42'));
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        '글을 낸 과제나 피드백이 있는 과제는 체크를 풀 수 없어요.'
      )
    );
  });

  it('T-G5-HW-FE-3 거절: 표시 요청이 실패하면 성공 알림 없이 다시 누르라는 안내만 낸다', async () => {
    const user = userEvent.setup();
    mocks.markDone.mockRejectedValue(new Error('fail'));
    renderWithQuery(<LessonPage studyRoomId={4} />);
    await user.click(await screen.findByTestId('lesson-homework-check-41'));
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        '완료로 표시하지 못했어요. 다시 눌러 주세요.'
      )
    );
    expect(mocks.toast).not.toHaveBeenCalledWith(
      '과제 완료로 표시했어요 · 선생님 화면에 보여요'
    );
  });
});
