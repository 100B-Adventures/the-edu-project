import type { ReactElement } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import MembersDropdown from './members-dropdown';

const toast = vi.hoisted(() => vi.fn());
const resume = vi.hoisted(() => vi.fn());
const terminate = vi.hoisted(() => vi.fn());
const remove = vi.hoisted(() => vi.fn());
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: toast,
}));
vi.mock('@/features/study-rooms/hooks', async () => {
  const { createTeacherStudyRoomHooks } = await vi.importActual<
    typeof import('@/features/study-rooms/hooks/room.query.hooks.teacher')
  >('@/features/study-rooms/hooks/room.query.hooks.teacher');
  return createTeacherStudyRoomHooks({
    removeMember: remove,
    terminateMember: terminate,
    resumeMember: resume,
  } as unknown as Parameters<typeof createTeacherStudyRoomHooks>[0]);
});

const show = (ui: ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
  );

const rejected = (code: string) => () =>
  Promise.reject({
    isAxiosError: true,
    response: { status: 400, data: { code } },
  });

const pressResume = async (code: string) => {
  toast.mockClear();
  resume.mockImplementation(rejected(code));
  const user = userEvent.setup();
  show(
    <MembersDropdown
      studyRoomId={7}
      memberId="11"
      isTerminated
    />
  );
  await user.click(screen.getByAltText('더보기'));
  await user.click(screen.getByText('수업 다시 시작하기'));
};

describe('구성원의 수업 다시 시작 실패', () => {
  it('정원이 꽉 찼으면 그 까닭을 알린다', async () => {
    await pressResume('STUDY_ROOM_CAPACITY_EXCEEDED');

    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1));
    expect(toast).toHaveBeenCalledWith(
      '정원이 꽉 차서 수업을 다시 시작할 수 없어요'
    );
  });

  it('다른 실패도 조용히 넘기지 않는다', async () => {
    await pressResume('SOMETHING_ELSE');

    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1));
    expect(toast).toHaveBeenCalledWith(
      '수업을 다시 시작하지 못했어요. 잠시 뒤 다시 눌러 주세요'
    );
  });
});

const press = async (label: string) => {
  const user = userEvent.setup();
  show(
    <MembersDropdown
      studyRoomId={7}
      memberId="11"
      isTerminated={label === '수업 다시 시작하기'}
    />
  );
  await user.click(screen.getByAltText('더보기'));
  await user.click(screen.getByText(label));
};

describe('구성원의 수업 다시 시작·종료 실패 까닭', () => {
  it.each([
    [
      '수업 다시 시작하기',
      'NOT_TERMINATED_STUDENT',
      '이미 수업을 다시 시작한 학생이에요',
    ],
    [
      '수업 다시 시작하기',
      'STUDY_ROOM_CLOSED',
      '종료된 스터디룸이에요. 스터디룸을 다시 시작한 뒤 바꿀 수 있어요',
    ],
    [
      '수업 종료하기',
      'ALREADY_TERMINATED_STUDENT',
      '이미 수업을 종료한 학생이에요',
    ],
    [
      '수업 종료하기',
      'STUDY_ROOM_CLOSED',
      '종료된 스터디룸이에요. 스터디룸을 다시 시작한 뒤 바꿀 수 있어요',
    ],
    [
      '수업 다시 시작하기',
      'STUDENT_NOT_FOUND_IN_STUDYROOM',
      '이미 내보낸 학생이에요',
    ],
    [
      '수업 종료하기',
      'STUDENT_NOT_FOUND_IN_STUDYROOM',
      '이미 내보낸 학생이에요',
    ],
    [
      '수업 종료하기',
      'SOMETHING_ELSE',
      '수업을 종료하지 못했어요. 잠시 뒤 다시 눌러 주세요',
    ],
  ])('%s 실패 %s', async (label, code, message) => {
    toast.mockClear();
    (label === '수업 다시 시작하기' ? resume : terminate).mockImplementation(
      rejected(code)
    );

    await press(label);

    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1));
    expect(toast).toHaveBeenCalledWith(message);
  });
});

describe('학생 내보내기 실패', () => {
  it.each([
    ['STUDENT_NOT_FOUND_IN_STUDYROOM', '이미 내보낸 학생이에요', false],
    [
      'STUDY_ROOM_CLOSED',
      '종료된 스터디룸이에요. 스터디룸을 다시 시작한 뒤 바꿀 수 있어요',
      false,
    ],
    [
      'SOMETHING_ELSE',
      '학생을 내보내지 못했어요. 잠시 뒤 다시 눌러 주세요',
      true,
    ],
  ])('%s', async (code, message, stays) => {
    toast.mockClear();
    remove.mockImplementation(rejected(code));
    const user = userEvent.setup();
    show(
      <MembersDropdown
        studyRoomId={7}
        memberId="11"
        isTerminated={false}
      />
    );
    await user.click(screen.getByAltText('더보기'));
    await user.click(screen.getByText('학생 내보내기'));
    await user.click(screen.getByRole('button', { name: /삭제|내보내기/ }));

    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1));
    expect(toast).toHaveBeenCalledWith(message);
    // 다시 눌러도 같은 답이면 확인 창을 닫는다.
    expect(screen.queryByRole('dialog') !== null).toBe(stays);
  });
});
