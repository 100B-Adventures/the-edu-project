import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LessonLinks } from './lesson-links';
import { TeacherLesson } from './teacher-lesson';

const mocks = vi.hoisted(() => ({ rows: [] as { id: number }[] }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/study-rooms/759/lesson',
}));

vi.mock('@/features/study-notes/hooks', () => ({
  useGetTeacherNotesList: () => ({
    data: { content: mocks.rows },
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
  useCreateShareLinkMutation: () => ({ mutateAsync: vi.fn() }),
  useAttachProblemMutation: () => ({ mutateAsync: vi.fn() }),
  useUploadBoardPhotosMutation: () => ({ mutateAsync: vi.fn() }),
  useSaveLessonInfoMutation: () => ({ mutateAsync: vi.fn() }),
  useTeacherLessonInfoQuery: () => ({ data: undefined }),
  useNoteProblemsQueries: () => [],
}));

vi.mock('@/features/teaching-lesson/components/teacher-lesson-parts', () => ({
  DayRow: ({
    note,
    linkSignal,
  }: {
    note: { id: number };
    linkSignal?: number;
  }) => (
    <li
      data-testid="day-row-mock"
      data-note={note.id}
      data-signal={linkSignal ?? 0}
    />
  ),
  StudentTabs: () => null,
  toLocalInput: () => '',
}));

describe('t.lesson 참고 영상 카드 머리 "+ 영상 링크" 칩(시안 t-lesson.html:175)', () => {
  beforeEach(() => {
    mocks.rows = [{ id: 11 }, { id: 7 }];
  });
  afterEach(() => vi.restoreAllMocks());

  it('T-LVC-1 수업 기록이 있으면 칩을 눌러 가장 최근(첫째) 수업 기록의 링크 입력을 연다', () => {
    render(<TeacherLesson studyRoomId={759} />);
    const chip = screen.getByTestId('lesson-video-chip');
    expect(chip).toBeEnabled();
    const rows = screen.getAllByTestId('day-row-mock');
    expect(rows[0]?.getAttribute('data-signal')).toBe('0');
    fireEvent.click(chip);
    const after = screen.getAllByTestId('day-row-mock');
    expect(after[0]?.getAttribute('data-signal')).toBe('1');
    expect(after[1]?.getAttribute('data-signal')).toBe('0');
  });

  it('T-LVC-2 거절: 수업 기록이 없으면 칩은 꺼지고 이유가 글자로 보인다', () => {
    mocks.rows = [];
    render(<TeacherLesson studyRoomId={759} />);
    expect(screen.getByTestId('lesson-video-chip')).toBeDisabled();
    expect(
      screen.getByTestId('lesson-video-chip-reason').textContent
    ).toContain('수업노트가 생기면');
  });

  it('T-LVC-3 LessonLinks 는 defaultOpen 이면 입력 칸이 처음부터 열려 있다', async () => {
    vi.spyOn(backendExtras, 'noteAttachments').mockResolvedValue({
      boards: [],
      links: [],
    });
    render(
      <LessonLinks
        noteId={4}
        editable
        defaultOpen
      />
    );
    expect(await screen.findByLabelText('영상 주소')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '링크 붙이기' }));
  });
});
