import { TeacherLesson } from '@/features/teaching-lesson/components/teacher-lesson';
import { BaseHeader } from '@/shared/components/sidebar/base-header';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  toast: vi.fn(),
  shareMutate: vi.fn(),
  memberId: 5 as number | undefined,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
  usePathname: () => '/study-rooms/759/homework',
}));

vi.mock('@/store', () => ({
  useMemberStore: (
    selector: (s: { member: { id?: number; role: string } }) => unknown
  ) => selector({ member: { id: mocks.memberId, role: 'ROLE_TEACHER' } }),
}));

vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: (message: string) => mocks.toast(message),
}));

vi.mock('@/features/study-notes/hooks', () => ({
  useGetTeacherNotesList: () => ({
    data: { content: [{ id: 11 }] },
    isPending: false,
  }),
}));

vi.mock('@/features/homework/hooks/teacher/useTeacherHomeworkQuries', () => ({
  useGetTeacherHomeworkList: () => ({
    data: { content: [] },
    isPending: false,
  }),
}));

vi.mock('@/features/teaching-lesson/hooks/use-lesson', () => ({
  useNoteAttachmentsQuery: () => ({ data: undefined, isPending: false }),
  useCreateShareLinkMutation: () => ({
    mutateAsync: mocks.shareMutate,
    isPending: false,
  }),
  useAttachProblemMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUploadBoardPhotosMutation: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useSaveLessonInfoMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useTeacherLessonInfoQuery: () => ({ data: undefined }),
  useNoteProblemsQueries: () => [],
}));

vi.mock('@/features/teaching-lesson/components/teacher-lesson-parts', () => ({
  DayRow: () => null,
  StudentTabs: () => null,
  toLocalInput: () => '',
}));

const setClipboard = (writeText: (text: string) => Promise<void>) => {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  Object.defineProperty(navigator, 'share', {
    value: undefined,
    configurable: true,
  });
};

describe('죽은 클릭 방지: 눌렀을 때 화면이 바뀌고 알린다', () => {
  beforeEach(() => {
    mocks.push.mockReset();
    mocks.toast.mockReset();
    mocks.shareMutate.mockReset();
    mocks.memberId = 5;
  });
  afterEach(() => vi.restoreAllMocks());

  it('프리뷰: 누르면 즉시 "여는 중" 으로 바뀌고 프리뷰 주소로 이동한다', () => {
    render(
      <BaseHeader
        studyRoomId={759}
        fallbackStudyRoomName="방"
      />
    );
    fireEvent.click(screen.getByTestId('room-preview-button'));
    expect(mocks.push).toHaveBeenCalledWith('/study-room-preview/759/5');
    expect(screen.getByTestId('room-preview-button').textContent).toContain(
      '여는 중'
    );
  });

  it('프리뷰: 내 정보가 아직 없어도 눌린 즉시 "여는 중" 이 보이고, 이동은 갖춰진 뒤에 한다', () => {
    mocks.memberId = undefined;
    const { rerender } = render(
      <BaseHeader
        studyRoomId={759}
        fallbackStudyRoomName="방"
      />
    );
    fireEvent.click(screen.getByTestId('room-preview-button'));
    expect(screen.getByTestId('room-preview-button').textContent).toContain(
      '여는 중'
    );
    expect(mocks.push).not.toHaveBeenCalled();
    mocks.memberId = 5;
    rerender(
      <BaseHeader
        studyRoomId={759}
        fallbackStudyRoomName="방 "
      />
    );
    expect(mocks.push).toHaveBeenCalledWith('/study-room-preview/759/5');
  });

  it('카톡으로 공유: 누르면 미리보기 시트가 뜨고 링크 복사가 되면 알림이 뜬다 (A161)', async () => {
    mocks.shareMutate.mockResolvedValue({ url: 'https://x.test/s/1' });
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    render(<TeacherLesson studyRoomId={759} />);
    fireEvent.click(screen.getByTestId('lesson-share-top'));
    const sheet = await screen.findByRole('dialog', {
      name: '카톡으로 보내면 이렇게 보여요',
    });
    expect(sheet.textContent).toContain('카톡으로 보내면 이렇게 보여요');
    fireEvent.click(screen.getByTestId('lesson-share-copy'));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith('https://x.test/s/1')
    );
    expect(mocks.toast).toHaveBeenCalledWith('링크를 복사했어요');
  });

  it('카톡으로 공유: 복사가 거부되면 시트 안에 링크를 보이고 오류를 남기지 않는다', async () => {
    mocks.shareMutate.mockResolvedValue({ url: 'https://x.test/s/2' });
    setClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    render(<TeacherLesson studyRoomId={759} />);
    fireEvent.click(screen.getByTestId('lesson-share-top'));
    await screen.findByRole('dialog', {
      name: '카톡으로 보내면 이렇게 보여요',
    });
    fireEvent.click(screen.getByTestId('lesson-share-copy'));
    const link = await screen.findByLabelText('공유 링크');
    expect((link as HTMLInputElement).value).toBe('https://x.test/s/2');
    expect(mocks.toast).toHaveBeenCalled();
  });

  it('카톡으로 공유: 링크 만들기가 실패하면 실패 문구가 보인다', async () => {
    mocks.shareMutate.mockRejectedValue(new Error('500'));
    setClipboard(vi.fn());
    render(<TeacherLesson studyRoomId={759} />);
    fireEvent.click(screen.getByTestId('lesson-share-top'));
    await waitFor(() =>
      expect(screen.getByTestId('lesson-share-result').textContent).toContain(
        '만들지 못했어요'
      )
    );
  });
});
