import StudentFreeRoomPage from '@/app/(private)/dashboard/student/room/page';
import { shellKeys } from '@/entities/shell';
import { renderWithQuery } from '@/tests/features/mvp-h-slice1/helpers';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ replace: vi.fn(), getTrack: vi.fn() }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('notFound');
  },
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock('@/entities/shell', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/entities/shell')>();
  return {
    ...actual,
    shellRepository: {
      ...actual.shellRepository,
      getTrack: mocks.getTrack,
    },
  };
});
vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHShellEnabled: () => true,
}));

const NONE = { track: 'FREE', primaryStudyRoomId: null, studyRoomCount: 0 };
const ONE = { track: 'ONE', primaryStudyRoomId: 41, studyRoomCount: 1 };
const FREE_TEXT = '무료 학생';

describe('학생 스터디룸 입구(/dashboard/student/room)', () => {
  beforeEach(() => {
    mocks.replace.mockReset();
    mocks.getTrack.mockReset();
  });

  it('조회 전에 들어오면 무료 학생 화면 대신 불러오는 상태를 보인다', async () => {
    mocks.getTrack.mockReturnValue(new Promise(() => {}));
    renderWithQuery(<StudentFreeRoomPage />);

    expect(await screen.findByRole('status')).toBeVisible();
    expect(screen.queryByText(FREE_TEXT)).toBeNull();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('늦게 온 수업 1개는 그 수업 화면으로 바꿔 연다', async () => {
    let answer: (value: unknown) => void = () => {};
    mocks.getTrack.mockReturnValue(
      new Promise((resolve) => (answer = resolve))
    );
    renderWithQuery(<StudentFreeRoomPage />);
    answer(ONE);

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith('/study-rooms/41/lesson')
    );
    expect(screen.queryByText(FREE_TEXT)).toBeNull();
  });

  it('수업이 둘이면 대표 수업을 열고, 58일 수업은 교무실을 연다', async () => {
    mocks.getTrack.mockResolvedValue({
      track: 'PAID',
      primaryStudyRoomId: 42,
      studyRoomCount: 2,
    });
    renderWithQuery(<StudentFreeRoomPage />);

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith('/study-rooms/42/note')
    );
  });

  it('수업 0개가 확인되면 무료 학생 화면을 보인다', async () => {
    mocks.getTrack.mockResolvedValue(NONE);
    renderWithQuery(<StudentFreeRoomPage />);

    expect(await screen.findByText(FREE_TEXT)).toBeVisible();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('조회에 실패하면 다시 불러오기를 보이고, 누르면 다시 확인한다', async () => {
    mocks.getTrack.mockRejectedValueOnce(new Error('500'));
    mocks.getTrack.mockResolvedValue(ONE);
    renderWithQuery(<StudentFreeRoomPage />);

    const retry = await screen.findByRole('button', { name: '다시 불러오기' });
    expect(screen.queryByText(FREE_TEXT)).toBeNull();
    fireEvent.click(retry);

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith('/study-rooms/41/lesson')
    );
  });

  it('저장된 "수업 없음"이 남아 있어도 다시 물어 수업 화면을 연다', async () => {
    mocks.getTrack.mockResolvedValue(ONE);
    const client = new QueryClient();
    client.setQueryData(shellKeys.track(), NONE);
    render(
      <QueryClientProvider client={client}>
        <StudentFreeRoomPage />
      </QueryClientProvider>
    );
    expect(screen.queryByText(FREE_TEXT)).toBeNull();

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith('/study-rooms/41/lesson')
    );
  });
});
