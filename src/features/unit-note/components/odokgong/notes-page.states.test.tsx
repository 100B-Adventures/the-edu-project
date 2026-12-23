import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NotesPage } from './notes-page';

const query = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
  refetch: vi.fn(),
}));

vi.mock('./program-task-strip', () => ({ ProgramTaskStrip: () => null }));
vi.mock('./pin-bar', () => ({ PinBar: () => null }));
vi.mock('./unit-notes-below', () => ({ UnitNotesBelow: () => null }));
vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useUnitNoteLibraryQuery: () => ({
    ...query.current,
    refetch: query.refetch,
  }),
}));

const renderPage = (state: Record<string, unknown>) => {
  query.current = state;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NotesPage />
    </QueryClientProvider>
  );
};

describe('내 노트 불러오는 중·실패(PR 915 리뷰)', () => {
  afterEach(() => vi.useRealTimers());

  it('불러오는 중은 시안 뼈대를 쓰고 5초가 넘으면 느림 안내가 뜬다(시안 E-C1)', () => {
    vi.useFakeTimers();
    renderPage({ isPending: true });
    expect(screen.getByTestId('notes-skeleton')).toHaveTextContent(
      '불러오는 중'
    );
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('screen-state-slow')).toHaveTextContent(
      '오래 걸리고 있어요'
    );
  });

  it('처음부터 실패하면 공용 안내 한 장(page)과 다시 불러오기가 나온다', () => {
    renderPage({ isPending: false, isError: true, isLoadingError: true });
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(
      '인터넷 연결을 확인하고 다시 불러와 주세요'
    );
    expect(alert.className).toContain('max-w-140');
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(query.refetch).toHaveBeenCalled();
  });

  it('거절: 받아 둔 목록이 있는 재조회 실패는 오류 화면으로 바꾸지 않는다', () => {
    renderPage({
      data: { nodes: [] },
      isPending: false,
      isError: true,
      isLoadingError: false,
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByTestId('notes-page')).toBeInTheDocument();
  });
});
