import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { NotesPage } from './notes-page';

const state = vi.hoisted(() => ({
  push: vi.fn(),
  cover: null as { pageId: number } | null,
  noNotes: false,
}));
vi.mock('./program-task-strip', () => ({ ProgramTaskStrip: () => null }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: state.push }),
}));

const node = (
  id: number,
  subject: string,
  depth: number,
  pageCount: number
) => ({
  nodeId: id,
  subject,
  depth,
  pageCount,
  name: `단원 ${id}`,
  displayName: `단원 ${id}`,
  parentId: null,
  coverPage: id === 1 ? state.cover : null,
  children: [],
  updatedAt: '2026-11-29T10:00:00',
});

vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useUnitNoteLibraryQuery: () => ({
    data: {
      nodes: [
        node(1, 'MIDDLE_MATH', 1, state.noNotes ? 0 : 1),
        node(4, 'MIDDLE_MATH', 1, 0),
        node(2, 'CALCULUS_1', 1, 0),
        node(3, 'AI_MATH', 1, 0),
      ],
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('./note-upload-button', () => ({ NoteUploadButton: () => null }));
vi.mock('./problem-import-dialog', () => ({ ProblemImportDialog: () => null }));
vi.mock('./unit-notes-below', () => ({
  UnitNotesBelow: ({
    nodeId,
    writeSignal,
  }: {
    nodeId: number;
    writeSignal: number;
  }) => (
    <div data-testid="below-stub">
      {nodeId}:{writeSignal}
    </div>
  ),
}));

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NotesPage />
    </QueryClientProvider>
  );

describe('NotesPage 클릭 대상(D-c)', () => {
  it('T-NOTE-CLICK-2 단원 폴더를 누르면 아래 패널로 스크롤·초점이 간다(첫 폴더 칸은 처음부터 펼쳐져 있다)', async () => {
    const user = userEvent.setup();
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    renderPage();
    expect(screen.getByTestId('below-stub')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /노트 열기$/ }));
    expect(scroll).toHaveBeenCalled();
    expect(screen.getByTestId('notes-below')).toHaveFocus();
  });

  it('T-NOTE-CLICK-3 헤더 개념노트 쓰기는 고른 단원이 없어도 펼친 단원에 쓰기 신호를 올린다', async () => {
    const user = userEvent.setup();
    Element.prototype.scrollIntoView = vi.fn();
    renderPage();
    await user.click(screen.getByRole('button', { name: '개념노트 쓰기' }));
    expect(screen.getByTestId('below-stub').textContent).toMatch(/:1$/);
  });

  it('T-NOTE-CLICK-4 새 단원 → 대단원 고르기 시트에서 단원을 고르면 그 단원 폴더가 생기고 노트가 열린다', async () => {
    const user = userEvent.setup();
    Element.prototype.scrollIntoView = vi.fn();
    renderPage();
    await user.click(screen.getByRole('button', { name: /새 단원/ }));
    expect(await screen.findByText('대단원 고르기')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /단원 4/ }));
    expect(screen.getByTestId('below-stub').textContent).toMatch(/^4:/);
    expect(
      screen.getByRole('button', { name: '단원 4 첫 노트 쓰기' })
    ).toBeInTheDocument();
  });

  it('T-NOTE-CLICK-5 대단원 고르기 시트의 닫기를 누르면 시트가 닫힌다', async () => {
    const user = userEvent.setup();
    Element.prototype.scrollIntoView = vi.fn();
    renderPage();
    await user.click(screen.getByRole('button', { name: /새 단원/ }));
    await user.click(await screen.findByRole('button', { name: '닫기' }));
    expect(screen.queryByTestId('grand-unit-picker')).toBeNull();
  });

  it('T-NOTE-CLICK-6 과목 알약 칩을 누르면 그 과목으로 바뀌고 노트가 없는 과목은 폴더 없이 새 단원 칸만 남는다', async () => {
    const user = userEvent.setup();
    renderPage();
    const tabs = () =>
      within(screen.getByRole('tablist', { name: '과목' })).getAllByRole('tab');
    expect(tabs()[0]).toHaveAttribute('aria-selected', 'true');
    await user.click(tabs()[1] as HTMLElement);
    expect(tabs()[1]).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByTestId('below-stub')).toBeNull();
    expect(screen.queryByRole('button', { name: /노트 열기$/ })).toBeNull();
  });

  it('T-NOTE-CLICK-7 헤더 개념노트 쓰기는 쪽이 있는 단원이면 그 단원의 쓰기 화면(note.write)으로 이동한다', async () => {
    const user = userEvent.setup();
    Element.prototype.scrollIntoView = vi.fn();
    state.cover = { pageId: 91 };
    state.push.mockClear();
    renderPage();
    await user.click(screen.getByRole('button', { name: '개념노트 쓰기' }));
    expect(state.push).toHaveBeenCalledWith(
      '/dashboard/student/unit-notes/1/write?pageId=91'
    );
    state.cover = null;
  });

  it('T-NOTE-R4-1 과목 칩에 전체가 없고 노트가 있는 첫 과목이 열려 그 과목에서 쓴 단원만 폴더로 보인다(시안 notes.html:159-164)', () => {
    renderPage();
    const tabs = within(screen.getByRole('tablist', { name: '과목' }));
    expect(tabs.queryByRole('tab', { name: '전체' })).toBeNull();
    expect(tabs.getByRole('tab', { selected: true })).toHaveTextContent(
      '중학 수학'
    );
    const results = within(screen.getByTestId('notes-results'));
    expect(results.getByText('단원 1')).toBeInTheDocument();
    expect(results.queryByText('단원 4')).toBeNull();
    expect(results.queryByText('단원 2')).toBeNull();
  });

  it('T-NOTE-R4-2 머리 쓰기·올리기는 글자 없는 원형 아이콘 버튼이고 새 단원 점선 칸은 폴더 줄 끝에 있다(시안 notes.html:153·164)', async () => {
    const user = userEvent.setup();
    renderPage();
    const write = screen.getByRole('button', { name: '개념노트 쓰기' });
    const upload = screen.getByTestId('notes-head-solve-upload');
    expect(write).toHaveTextContent('');
    expect(upload).toHaveTextContent('');
    const list = within(screen.getByTestId('notes-results')).getByRole('list');
    const tile = within(list).getByTestId('notes-new-unit');
    expect(tile).toHaveTextContent('새 단원');
    await user.click(tile);
    expect(screen.getByTestId('grand-unit-picker')).toBeInTheDocument();
  });

  it('T-NOTE-S10-1 시안에 없는 보기·정렬·검색 도구줄과 단원 N개 라벨은 그리지 않는다(시안 notes.html:159-167)', () => {
    renderPage();
    expect(screen.queryByTestId('notes-tools-toggle')).toBeNull();
    expect(screen.queryByRole('tablist', { name: '보기' })).toBeNull();
    expect(screen.queryByText(/^단원 \d+개$/)).toBeNull();
    expect(screen.queryByRole('button', { name: '이전 책장' })).toBeNull();
  });

  it('T-NOTE-S10-2 노트가 한 장도 없으면 책장 대신 빈 상태 상자와 대단원 고르기 버튼을 보인다(시안 notes.html:154)', async () => {
    const user = userEvent.setup();
    state.noNotes = true;
    // 다른 과목 노드도 0쪽이라 library 전체가 0쪽이다.
    renderPage();
    expect(
      screen.getByText('첫 단원을 고르면 노트 한 권이 생겨요')
    ).toBeInTheDocument();
    expect(screen.queryByTestId('notes-shelf')).toBeNull();
    await user.click(screen.getByRole('button', { name: /대단원 고르기/ }));
    expect(screen.getByTestId('grand-unit-picker')).toBeInTheDocument();
    state.noNotes = false;
  });
});
