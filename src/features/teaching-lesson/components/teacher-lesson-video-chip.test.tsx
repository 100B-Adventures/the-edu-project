import type { ReactElement } from 'react';

import {
  type NoteLink,
  backendExtras,
} from '@/features/mvp-h-slice3/api/backend-extras';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render as baseRender, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TeacherLesson } from './teacher-lesson';

const mocks = vi.hoisted(() => ({
  rows: [] as { id: number; title: string; taughtAt: string }[],
  pending: false,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/study-rooms/759/lesson',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/features/study-notes/hooks', () => ({
  useGetTeacherNotesList: () => ({
    data: { content: mocks.rows },
    isPending: mocks.pending,
  }),
  useGetTeacherNoteDetail: () => ({ data: undefined }),
  useGetTeacherNoteMembers: () => ({ data: undefined }),
}));

vi.mock('@/features/homework/hooks/teacher/useTeacherHomeworkQuries', () => ({
  useGetTeacherHomeworkList: () => ({
    data: { content: [] },
    isPending: false,
  }),
}));

// 링크 조회(useNoteAttachmentsQuery)는 진짜를 쓴다. 카드와 수업 기록이 같은 조회를 보는지가 검사 대상이다.
vi.mock('../hooks/use-lesson', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/use-lesson')>()),
  useCreateShareLinkMutation: () => ({ mutateAsync: vi.fn() }),
  useAttachProblemMutation: () => ({ mutateAsync: vi.fn() }),
  useUploadBoardPhotosMutation: () => ({ mutateAsync: vi.fn() }),
  useSaveLessonInfoMutation: () => ({ mutateAsync: vi.fn() }),
  useTeacherLessonInfoQuery: () => ({ data: undefined }),
  useNoteProblemsQueries: () => [],
}));

const render = (ui: ReactElement) =>
  baseRender(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={new QueryClient()}>
        {children}
      </QueryClientProvider>
    ),
  });

const card = () => within(screen.getByRole('region', { name: '참고 영상' }));
const firstDaySummary = () =>
  screen.getAllByTestId('lesson-day-summary')[0] as HTMLElement;

describe('t.lesson 참고 영상 카드(시안 t-lesson.html:175,245)', () => {
  let stored: Record<number, NoteLink[]>;
  const scrolled = vi.fn();

  beforeEach(() => {
    mocks.rows = [
      { id: 11, title: '미분', taughtAt: '2026-11-17T10:00:00' },
      { id: 7, title: '원', taughtAt: '2026-11-12T10:00:00' },
    ];
    mocks.pending = false;
    stored = {};
    scrolled.mockReset();
    Element.prototype.scrollIntoView = scrolled;
    vi.spyOn(backendExtras, 'noteAttachments').mockImplementation(
      async (id) => ({
        boards: [],
        links: [...(stored[id] ?? [])],
        lessonBoards: [],
      })
    );
    vi.spyOn(backendExtras, 'addNoteLink').mockImplementation(
      async (id, input) => {
        stored[id] = [{ id: 1, url: input.url, title: '외분점 3분 정리' }];
        return 'OK';
      }
    );
    vi.spyOn(backendExtras, 'removeNoteLink').mockImplementation(async (id) => {
      stored[id] = [];
      return true;
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('T-LVC-1 접힌 최근 수업 기록도 칩을 누르면 펼쳐지고 영상 주소 입력으로 화면과 포커스가 간다', async () => {
    render(<TeacherLesson studyRoomId={759} />);
    await userEvent.click(firstDaySummary());
    expect(firstDaySummary()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('영상 주소')).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId('lesson-video-chip'));

    const input = await screen.findByLabelText('영상 주소');
    expect(input).toHaveFocus();
    expect(scrolled.mock.contexts).toContain(input);
    expect(screen.getAllByLabelText('영상 주소')).toHaveLength(1);

    // 입력이 이미 열려 있어도 다시 누르면 입력으로 되돌아온다.
    input.blur();
    await userEvent.click(screen.getByTestId('lesson-video-chip'));
    expect(input).toHaveFocus();
  });

  it('T-LVC-2 거절: 수업 기록이 없으면 칩은 꺼지고 이유가 글자로 보인다', () => {
    mocks.rows = [];
    render(<TeacherLesson studyRoomId={759} />);
    expect(screen.getByTestId('lesson-video-chip')).toBeDisabled();
    expect(
      screen.getByTestId('lesson-video-chip-reason').textContent
    ).toContain('수업노트가 생기면');
    expect(
      card().queryByText('이 수업에 연결된 영상이 없어요.')
    ).not.toBeInTheDocument();
  });

  it('T-LVC-3 링크를 붙이면 카드에 영상이 보이고 지우면 다시 빈 문구가 된다', async () => {
    render(<TeacherLesson studyRoomId={759} />);
    expect(
      await card().findByText('이 수업에 연결된 영상이 없어요.')
    ).toBeInTheDocument();

    await userEvent.click(screen.getByTestId('lesson-video-chip'));
    await userEvent.type(
      await screen.findByLabelText('영상 주소'),
      'https://youtu.be/abc'
    );
    await userEvent.click(screen.getByRole('button', { name: '링크 붙이기' }));

    expect(
      await card().findByRole('link', { name: '외분점 3분 정리' })
    ).toHaveAttribute('href', 'https://youtu.be/abc');
    expect(
      card().queryByText('이 수업에 연결된 영상이 없어요.')
    ).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: '외분점 3분 정리 링크 지우기' })
    );
    expect(
      await card().findByText('이 수업에 연결된 영상이 없어요.')
    ).toBeInTheDocument();
  });

  it('T-LVC-4 수업 목록을 받는 중에는 없다고 말하지 않는다', () => {
    mocks.rows = [];
    mocks.pending = true;
    render(<TeacherLesson studyRoomId={759} />);
    expect(card().getByTestId('lesson-video-loading')).toBeInTheDocument();
    expect(
      screen.queryByTestId('lesson-video-chip-reason')
    ).not.toBeInTheDocument();
  });
});
