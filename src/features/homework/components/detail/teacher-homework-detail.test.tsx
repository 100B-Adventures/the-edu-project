import { useReducer, useState } from 'react';

import { dialogReducer, initialDialogState } from '@/shared/components/dialog';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { HomeworkDialog } from '../dialog';
import { StudentHomeworkDetail } from './student-homework-detail';
import { TeacherHomeworkDetail } from './teacher-homework-detail';

const mocks = vi.hoisted(() => ({
  removeFeedback: vi.fn(),
  push: vi.fn(),
  removeHomework: vi.fn(),
  removeSubmission: vi.fn(),
  role: 'ROLE_TEACHER',
  isError: false,
}));

// 실제 mutation 처럼 요청을 보내면 진행 중 상태가 된다.
function usePendingMutation(send: (...args: unknown[]) => void) {
  const [isPending, setPending] = useState(false);
  return {
    isPending,
    mutate: (...args: unknown[]) => {
      setPending(true);
      send(...args);
    },
  };
}

const student = (id: number, name: string) => ({
  id,
  studentId: id + 1000,
  studentName: name,
  status: 'SUBMIT',
  submission: { content: `${name} 제출`, modifiedSubmissionAt: '2026-12-01' },
  feedback: { content: `${name} 피드백`, modifiedFeedbackAt: '2026-12-02' },
});

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.push }),
}));
vi.mock('@/shared/hooks', async (load) => ({
  ...(await load<object>()),
  useRole: () => ({ role: mocks.role, isLoading: false }),
}));
vi.mock('@/shared/hooks/use-role', () => ({
  useRole: () => ({ role: mocks.role, isLoading: false }),
}));
vi.mock('../../hooks/teacher/useTeacherHomeworkQuries', () => {
  const useGetTeacherHomeworkDetail = () => ({
    isPending: false,
    isError: mocks.isError,
    data: {
      homework: { title: '과제', content: '본문' },
      homeworkStudents: [student(11, '가학생'), student(22, '나학생')],
    },
  });
  return { useGetTeacherHomeworkDetail };
});
vi.mock('../../hooks/student/useStudentHomeworkQuries', () => ({
  useStudentHomeworkDetail: () => ({
    isPending: false,
    data: {
      homework: { title: '과제', content: '본문' },
      myHomeworkStudent: student(33, '다학생'),
      otherHomeworkStudents: [],
    },
  }),
}));
vi.mock('../../hooks/parent/useStudentHomeworkQuries', () => ({
  useParentHomeworkDetail: () => ({ isPending: false }),
}));
vi.mock('../../hooks/teacher/useTeacherHomeworkFeedbackMutations', () => ({
  useDeleteTeacherHomeworkFeedback: () =>
    usePendingMutation(mocks.removeFeedback),
  useUpdateTeacherHomeworkFeedback: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
}));
vi.mock('../../hooks/teacher/useTeacherHomeworkMutations', () => ({
  useTeacherDeleteHomework: () => usePendingMutation(mocks.removeHomework),
}));
vi.mock('../../hooks/student/useStudentHomeworkMutations', () => ({
  useRemoveStudentHomework: () => usePendingMutation(mocks.removeSubmission),
  useUpdateStudentHomework: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/shared/components/editor', () => ({
  TextViewer: () => null,
  TextEditor: () => null,
  parseEditorContent: (content: unknown) => content,
  mergeResolvedContentWithMediaIds: (content: unknown) => content,
  prepareContentForSave: () => ({ contentString: '' }),
}));
vi.mock('./teacher-submission-content', () => ({
  TeacherHomeworkSubmissionContent: () => null,
}));
vi.mock('./teacher-homework-content', () => ({
  TeacherHomeworkContent: () => null,
}));

function Screen({ Detail = TeacherHomeworkDetail }) {
  const [dialog, dispatch] = useReducer(dialogReducer, initialDialogState);
  return (
    <Detail
      studyRoomId={1}
      homeworkId={2}
      dialog={dialog}
      dispatch={dispatch}
    />
  );
}

async function openFeedbackDelete(index: number) {
  const user = userEvent.setup();
  const card = screen
    .getAllByText('선생님 피드백')
    [index]!.closest('.rounded-xl') as HTMLElement;
  await user.click(within(card).getByRole('button'));
  await user.click(await screen.findByRole('menuitem', { name: '삭제' }));
  return user;
}

describe('과제 상세 피드백 삭제', () => {
  beforeEach(() => {
    mocks.removeFeedback.mockReset();
    mocks.removeHomework.mockReset();
    mocks.removeSubmission.mockReset();
    mocks.role = 'ROLE_TEACHER';
    mocks.isError = false;
  });

  it.each([
    [0, 11],
    [1, 22],
  ])('%i번째 카드에서 지우면 학생 %i 것만 지운다', async (index, id) => {
    render(<Screen />);
    const user = await openFeedbackDelete(index);

    const dialogs = screen.getAllByRole('dialog', { hidden: true });
    expect(dialogs).toHaveLength(1);

    await user.click(
      within(dialogs[0]!).getByRole('button', { name: '삭제', hidden: true })
    );

    expect(mocks.removeFeedback).toHaveBeenCalledTimes(1);
    expect(mocks.removeFeedback.mock.calls[0]?.[0]).toMatchObject({
      studyRoomId: 1,
      homeworkId: 2,
      homeworkStudentId: id,
    });
  });

  it('학생 번호가 없으면 삭제 요청을 보내지 않는다', async () => {
    const user = userEvent.setup();
    render(
      <HomeworkDialog
        state={{
          status: 'open',
          scope: 'homework-feedback',
          kind: 'delete',
          payload: { homeworkId: 2 },
        }}
        dispatch={vi.fn()}
        studyRoomId={1}
        homeworkId={2}
      />
    );

    await user.click(
      screen.getByRole('button', { name: '삭제', hidden: true })
    );

    expect(mocks.removeFeedback).not.toHaveBeenCalled();
  });

  it('과제를 지운 뒤 확인을 누르면 과제 목록으로 간다', async () => {
    mocks.removeHomework.mockImplementation((_vars, options) =>
      options.onSuccess()
    );
    const user = userEvent.setup();
    render(<Screen />);
    const badge = screen.getByText('진행중').parentElement as HTMLElement;
    await user.click(within(badge).getByRole('button'));
    await user.click(await screen.findByRole('menuitem', { name: '삭제하기' }));
    await user.click(
      screen.getByRole('button', { name: '삭제', hidden: true })
    );
    await user.click(
      screen.getByRole('button', { name: '확인', hidden: true })
    );

    expect(mocks.push).toHaveBeenCalledWith('/study-rooms/1/homework');
  });

  it('왼쪽 칸이 다시 불러오기에 실패해도 카드의 삭제 창은 뜬다', async () => {
    mocks.isError = true;
    render(<Screen />);

    await openFeedbackDelete(0);

    expect(screen.getAllByRole('dialog', { hidden: true })).toHaveLength(1);
  });

  it('학생이 제출을 지우면 자기 번호로 요청한다', async () => {
    mocks.role = 'ROLE_STUDENT';
    const user = userEvent.setup();
    render(<Screen Detail={StudentHomeworkDetail} />);
    // 학생 화면의 메뉴 단추는 내 제출 카드의 것 하나다.
    await user.click(screen.getByRole('button', { name: 'study-notes' }));
    await user.click(await screen.findByRole('menuitem', { name: '삭제하기' }));
    await user.click(
      screen.getByRole('button', { name: '삭제', hidden: true })
    );

    expect(mocks.removeSubmission).toHaveBeenCalledTimes(1);
    expect(mocks.removeSubmission.mock.calls[0]?.[0]).toMatchObject({
      studyRoomId: 1,
      homeworkId: 2,
      homeworkStudentId: 33,
    });
  });

  it('삭제 단추를 두 번 눌러도 요청은 한 번이다', async () => {
    render(<Screen />);
    const user = await openFeedbackDelete(0);
    const confirm = screen.getByTestId('studyroom-delete-confirm-button');

    await user.dblClick(confirm);

    expect(mocks.removeFeedback).toHaveBeenCalledTimes(1);
    expect(confirm).toBeDisabled();
  });

  it('창이 열린 뒤 왼쪽 칸이 오류로 바뀌어도 누른 학생 것을 지운다', async () => {
    const view = render(<Screen />);
    const user = await openFeedbackDelete(1);

    mocks.isError = true;
    view.rerender(<Screen />);
    expect(screen.getByText('데이터를 불러오지 못했습니다.')).toBeDefined();
    await user.click(screen.getByTestId('studyroom-delete-confirm-button'));

    expect(mocks.removeFeedback).toHaveBeenCalledTimes(1);
    expect(mocks.removeFeedback.mock.calls[0]?.[0]).toMatchObject({
      homeworkStudentId: 22,
    });
  });
});
