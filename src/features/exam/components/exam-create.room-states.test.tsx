import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { ExamCreate } from './exam-create';

const query = vi.hoisted(() => ({
  data: undefined as unknown[] | undefined,
  isError: false,
  refetch: vi.fn(),
}));
vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({ ...query }),
}));
vi.mock('@/features/exam/hooks/use-exam-mutation', () => ({
  useCreateExam: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useAssignExam: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));
vi.mock('@/features/exam/hooks/use-exam-query', () => ({
  useQuestionBankQuery: () => ({ data: { content: [], totalElements: 0 } }),
}));
vi.mock('./question-bank-picker', () => ({
  QuestionBankPicker: ({
    onToggle,
  }: {
    onToggle: (question: object) => void;
  }) => (
    <button
      type="button"
      onClick={() => onToggle({ challengeId: 1, treeNodePath: '단원' })}
    >
      담기
    </button>
  ),
}));
vi.mock('./tree-node-picker', () => ({ TreeNodePicker: () => null }));

const room = (id: number, name: string, enrollmentStatus = 'OPERATING') => ({
  id,
  name,
  enrollmentStatus,
});
const AUTO = '이 수업에서 열어 미리 골라졌습니다';

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.scrollIntoView = () => {};
});
beforeEach(() => {
  query.data = [room(41, '화목반'), room(40, '지난 반', 'CLOSED')];
  query.isError = false;
});

const trigger = () => screen.getByTestId('teacher-exam-room');
const publish = () => screen.getByTestId('teacher-exam-assign-button');
const pick = async () => {
  await userEvent.click(screen.getByRole('button', { name: '담기' }));
};

describe('주소로 받은 수업', () => {
  it('골라졌을 때만 미리 골라졌다고 말한다', () => {
    render(<ExamCreate initialStudyRoomId={41} />);
    expect(trigger()).toHaveTextContent('화목반');
    expect(screen.getByText(AUTO)).toBeInTheDocument();
  });

  it('주소로 받지 않았으면 미리 골라졌다고 하지 않는다', () => {
    render(<ExamCreate />);
    expect(screen.queryByText(AUTO)).not.toBeInTheDocument();
  });

  it('종료한 수업이면 다른 수업을 대신 고르지 않고 까닭을 알린다', async () => {
    render(<ExamCreate initialStudyRoomId={40} />);
    await pick();

    expect(trigger()).toHaveTextContent('수업 고르기');
    expect(publish()).toBeDisabled();
    expect(
      screen.getByText(
        '종료한 수업이라 시험을 낼 수 없어요. 다른 수업을 골라 주세요'
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(AUTO)).not.toBeInTheDocument();
  });

  it('내 목록에 없는 수업이면 그렇게만 말하고 고르지 않는다', () => {
    render(<ExamCreate initialStudyRoomId={999} />);
    expect(trigger()).toHaveTextContent('수업 고르기');
    expect(
      screen.getByText('내 수업 목록에 없는 수업이에요. 수업을 골라 주세요')
    ).toBeInTheDocument();
  });
});

describe('고를 수업이 없을 때', () => {
  it.each([
    ['불러오는 중', undefined, false, '수업을 불러오는 중이에요'],
    ['불러오기 실패', undefined, true, '수업 목록을 불러오지 못했어요'],
    ['수업 없음', [], false, '아직 수업이 없어요'],
    [
      '모두 종료',
      [room(40, '지난 반', 'CLOSED')],
      false,
      '모든 수업이 종료됐어요. 스터디룸을 다시 시작하면 낼 수 있어요',
    ],
  ] as const)('%s', (_, data, isError, text) => {
    query.data = data as unknown[] | undefined;
    query.isError = isError;
    render(<ExamCreate />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('불러오기에 실패하면 다시 부를 수 있다', async () => {
    query.data = undefined;
    query.isError = true;
    render(<ExamCreate />);
    await userEvent.click(
      screen.getByRole('button', { name: '수업 다시 불러오기' })
    );
    expect(query.refetch).toHaveBeenCalled();
  });
});

describe('고른 뒤 그 수업이 종료되면', () => {
  it('선택을 비우고 단추를 끄며 까닭을 알린다', async () => {
    const view = render(<ExamCreate initialStudyRoomId={41} />);
    await pick();
    expect(publish()).toBeEnabled();

    query.data = [room(41, '화목반', 'CLOSED'), room(42, '다른 반')];
    view.rerender(<ExamCreate initialStudyRoomId={41} />);

    expect(trigger()).toHaveTextContent('수업 고르기');
    expect(publish()).toBeDisabled();
    expect(
      screen.getByText(
        '종료한 수업이라 시험을 낼 수 없어요. 다른 수업을 골라 주세요'
      )
    ).toBeInTheDocument();
  });
});
