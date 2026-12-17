import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotesPage } from './notes-page';

const mocks = vi.hoisted(() => ({ toast: vi.fn() }));

const leaf = (id: number, displayName: string, pageCount: number) => ({
  nodeId: id,
  subject: 'CALCULUS_1',
  depth: 2,
  pageCount,
  displayName,
  parentId: null,
  openPins: 0,
  coverPage: null,
  lastPageAt: null,
});

vi.mock('./program-task-strip', () => ({ ProgramTaskStrip: () => null }));
vi.mock('./pin-bar', () => ({ PinBar: () => null }));
vi.mock('./unit-notes-below', () => ({ UnitNotesBelow: () => null }));
vi.mock('@/entities/solution-note', () => ({
  solutionNoteKeys: { byNode: (id: number) => ['solution-note', id] },
  solutionNoteRepository: {
    getHistoryByNode: vi.fn().mockResolvedValue({ items: [] }),
  },
}));
vi.mock('@/shared/components/ui', async (orig) => ({
  ...(await orig<object>()),
  SearchInput: () => <input aria-label="단원 검색" />,
  showBottomToast: mocks.toast,
}));
vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useUnitNoteLibraryQuery: () => ({
    data: { nodes: [leaf(1, '미분', 1), leaf(2, '적분', 0)] },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NotesPage />
    </QueryClientProvider>
  );

describe('N7 새 단원 만들기 토스트 (시안 notes.html:183)', () => {
  beforeEach(() => {
    mocks.toast.mockClear();
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it('N7-1 없는 단원을 "노트 한 권 만들기" 로 고르면 "{과목} {단원} 노트를 만들었어요" 토스트가 뜬다', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByTestId('notes-new-unit'));
    await user.click(
      within(await screen.findByTestId('grand-unit-picker')).getByRole(
        'button',
        { name: /^적분/ }
      )
    );
    expect(mocks.toast).toHaveBeenCalledWith('미적분Ⅰ 적분 노트를 만들었어요');
  });

  it('N7-2 거절: 이미 있는 단원 "이미 있어요 · 열기" 는 토스트가 없다', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByTestId('notes-new-unit'));
    await user.click(
      within(await screen.findByTestId('grand-unit-picker')).getByRole(
        'button',
        { name: /^미분/ }
      )
    );
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it('T-F1-A231 새 단원 창 머리의 ×를 누르면 창만 닫히고 토스트·새 노트는 없다(시안 notes.html #pkx)', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByTestId('notes-new-unit'));
    await user.click(
      within(await screen.findByTestId('grand-unit-picker')).getByTestId(
        'grand-unit-picker-x'
      )
    );
    expect(screen.queryByTestId('grand-unit-picker')).toBeNull();
    expect(mocks.toast).not.toHaveBeenCalled();
  });
});
