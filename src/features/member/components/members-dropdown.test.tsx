import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import MembersDropdown from './members-dropdown';

const toast = vi.hoisted(() => vi.fn());
const resume = vi.hoisted(() => vi.fn());
const terminate = vi.hoisted(() => vi.fn());
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: toast,
}));
vi.mock('@/features/study-rooms/hooks', () => {
  const idle = () => ({ mutate: vi.fn(), isPending: false });
  return {
    useRemoveMember: idle,
    useTerminateMember: () => ({ mutate: terminate, isPending: false }),
    useResumeMember: () => ({ mutate: resume, isPending: false }),
  };
});

const pressResume = async (code: string) => {
  resume.mockImplementation((_, options) =>
    options?.onError?.({
      isAxiosError: true,
      response: { status: 400, data: { code } },
    })
  );
  const user = userEvent.setup();
  render(
    <MembersDropdown
      studyRoomId={7}
      memberId="11"
      isTerminated
    />
  );
  await user.click(screen.getByAltText('더보기'));
  await user.click(screen.getByText('수업 재개하기'));
};

describe('구성원의 수업 재개 실패', () => {
  it('정원이 꽉 찼으면 그 까닭을 알린다', async () => {
    await pressResume('STUDY_ROOM_CAPACITY_EXCEEDED');

    expect(toast).toHaveBeenCalledWith(
      '정원이 꽉 차서 수업을 재개할 수 없어요'
    );
  });

  it('다른 실패도 조용히 넘기지 않는다', async () => {
    await pressResume('SOMETHING_ELSE');

    expect(toast).toHaveBeenCalledWith(
      '수업을 재개하지 못했어요. 잠시 뒤 다시 눌러 주세요'
    );
  });
});

const fail =
  (code: string) =>
  (_: unknown, options?: { onError?: (error: unknown) => void }) =>
    options?.onError?.({
      isAxiosError: true,
      response: { status: 400, data: { code } },
    });

const press = async (label: string) => {
  const user = userEvent.setup();
  render(
    <MembersDropdown
      studyRoomId={7}
      memberId="11"
      isTerminated={label === '수업 재개하기'}
    />
  );
  await user.click(screen.getByAltText('더보기'));
  await user.click(screen.getByText(label));
};

describe('구성원의 수업 재개·종료 실패 까닭', () => {
  it.each([
    [
      '수업 재개하기',
      'NOT_TERMINATED_STUDENT',
      '이미 수업을 재개한 학생이에요',
    ],
    [
      '수업 재개하기',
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
      '수업 종료하기',
      'SOMETHING_ELSE',
      '수업을 종료하지 못했어요. 잠시 뒤 다시 눌러 주세요',
    ],
  ])('%s 실패 %s', async (label, code, message) => {
    toast.mockClear();
    (label === '수업 재개하기' ? resume : terminate).mockImplementation(
      fail(code)
    );

    await press(label);

    expect(toast).toHaveBeenCalledWith(message);
  });
});
