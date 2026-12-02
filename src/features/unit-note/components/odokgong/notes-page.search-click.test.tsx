import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { NotesPage } from './notes-page';

const state = vi.hoisted(() => ({
  push: vi.fn(),
  cover: null as { pageId: number } | null,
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

vi.mock('@/shared/components/ui', async (orig) => ({
  ...(await orig<object>()),
  // 아이콘 svg 를 jsdom 이 못 읽어 입력 틀만 같게 대체: 버튼은 onSearch(value) 를 부른다.
  SearchInput: ({
    value,
    onChange,
    onSearch,
  }: {
    value: string;
    onChange: (v: string) => void;
    onSearch: (v: string) => void;
  }) => (
    <div>
      <input
        aria-label="단원 검색"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        aria-label="검색"
        onClick={() => onSearch(value)}
      />
    </div>
  ),
}));

vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useUnitNoteLibraryQuery: () => ({
    data: {
      nodes: [
        node(1, 'MIDDLE_MATH', 1, 1),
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
  it('T-NOTE-CLICK-1 검색 버튼을 누르면 결과 영역으로 초점이 옮겨 간다', async () => {
    const user = userEvent.setup();
    Element.prototype.scrollIntoView = vi.fn();
    renderPage();
    await user.click(screen.getByTestId('notes-tools-toggle'));
    await user.click(screen.getByRole('button', { name: '검색' }));
    expect(screen.getByTestId('notes-results')).toHaveFocus();
  });

  it('T-NOTE-CLICK-2 단원 카드를 누르면 아래 패널이 열리고 그 패널로 스크롤·초점이 간다', async () => {
    const user = userEvent.setup();
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    renderPage();
    await user.click(screen.getByRole('button', { name: /노트 열기$/ }));
    expect(screen.getByTestId('below-stub')).toBeInTheDocument();
    expect(scroll).toHaveBeenCalled();
    expect(screen.getByTestId('notes-below')).toHaveFocus();
  });

  it('T-NOTE-CLICK-3 헤더 개념노트 쓰기는 고른 단원이 없어도 첫 단원을 열고 쓰기 신호를 올린다', async () => {
    const user = userEvent.setup();
    Element.prototype.scrollIntoView = vi.fn();
    renderPage();
    await user.click(screen.getByRole('button', { name: '개념노트 쓰기' }));
    expect(screen.getByTestId('below-stub').textContent).toMatch(/:1$/);
  });

  it('T-NOTE-CLICK-4 새 단원 → 대단원 고르기 시트에서 단원을 고르면 그 단원 노트가 열린다', async () => {
    const user = userEvent.setup();
    Element.prototype.scrollIntoView = vi.fn();
    renderPage();
    await user.click(screen.getByRole('button', { name: /새 단원/ }));
    expect(await screen.findByText('대단원 고르기')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /단원 1/ }));
    expect(screen.getByTestId('below-stub').textContent).toMatch(/^1:/);
  });

  it('T-NOTE-CLICK-5 대단원 고르기 시트의 닫기를 누르면 시트가 닫힌다', async () => {
    const user = userEvent.setup();
    Element.prototype.scrollIntoView = vi.fn();
    renderPage();
    await user.click(screen.getByRole('button', { name: /새 단원/ }));
    await user.click(await screen.findByRole('button', { name: '닫기' }));
    expect(screen.queryByTestId('grand-unit-picker')).toBeNull();
  });

  it('T-NOTE-CLICK-6 책장 화살표로 과목 탭이 넘어가고 끝에서는 반대쪽 끝으로 돈다', async () => {
    const user = userEvent.setup();
    renderPage();
    const tabs = () =>
      within(screen.getByRole('tablist', { name: '과목' })).getAllByRole('tab');
    expect(tabs()[0]).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: '다음 책장' }));
    expect(tabs()[1]).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: '이전 책장' }));
    await user.click(screen.getByRole('button', { name: '이전 책장' }));
    expect(tabs().at(-1)).toHaveAttribute('aria-selected', 'true');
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

  it('T-NOTE-R4-1 과목 칩에 전체가 없고 노트가 있는 첫 과목이 열려 그 과목 단원만 보인다(시안 notes.html:160)', () => {
    renderPage();
    const tabs = within(screen.getByRole('tablist', { name: '과목' }));
    expect(tabs.queryByRole('tab', { name: '전체' })).toBeNull();
    expect(tabs.getByRole('tab', { selected: true })).toHaveTextContent(
      '중학 수학 1/1'
    );
    const results = within(screen.getByTestId('notes-results'));
    expect(results.getByText('단원 1')).toBeInTheDocument();
    expect(results.queryByText('단원 2')).toBeNull();
  });

  it('T-NOTE-R4-2 머리 쓰기·올리기는 글자 없는 원형 아이콘 버튼이고 새 단원 점선 칸은 단원 줄 끝에 있다(시안 notes.html:153·164)', async () => {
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

  it('T-NOTE-R5-1 보기·정렬·검색은 접혀 있다가 누르면 펼쳐진다(FDD §5.4 유지, 시안 배치에 가깝게)', async () => {
    const user = userEvent.setup();
    renderPage();
    const toggle = screen.getByTestId('notes-tools-toggle');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('tablist', { name: '보기' })).toBeNull();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('tablist', { name: '보기' })).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: '정렬' })).toBeInTheDocument();
  });
});
