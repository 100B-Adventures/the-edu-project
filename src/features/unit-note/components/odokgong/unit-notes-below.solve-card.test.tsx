import { renderWithProviders } from '@/tests/utils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { UnitNotesBelow } from './unit-notes-below';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  getDetail: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/entities/solution-note', () => ({
  solutionNoteKeys: { byNode: (nodeId: number) => ['solution-note', nodeId] },
  solutionNoteRepository: {
    getHistoryByNode: vi.fn().mockResolvedValue({
      items: [
        {
          solutionNoteId: 5,
          submittedAt: '2026-11-26T10:00:00',
          isCorrect: true,
          labels: [],
          thumbUrl: null,
          versionCount: 1,
        },
      ],
    }),
    getDetail: mocks.getDetail,
  },
}));
vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useUnitNoteLibraryQuery: () => ({ data: { nodes: [] } }),
  useUnitNoteDetailQuery: () => ({
    data: {
      nodes: [{ nodeId: 12, displayName: '지수' }],
      detail: { pages: [] },
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

describe('N8 풀이 카드는 문제 풀이로 간다 (시안 notes.html:151 data-go=day.solve)', () => {
  it('N8-1 풀이 카드를 누르면 풀이노트가 아니라 그 문제 풀이 주소로 이동한다', async () => {
    mocks.getDetail.mockResolvedValue({ challengeId: 77 });
    const user = userEvent.setup();
    renderWithProviders(
      <UnitNotesBelow
        nodeId={12}
        onOpenImport={vi.fn()}
      />
    );
    await user.click(await screen.findByRole('button', { name: /풀이 열기/ }));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith('/open-challenge/77?retry=1')
    );
    expect(mocks.push).not.toHaveBeenCalledWith(
      expect.stringContaining('solution-notes')
    );
  });

  it('N8-2 거절: 문제 번호를 못 찾으면 풀이노트가 아니라 N회독 목록으로 간다', async () => {
    mocks.push.mockClear();
    mocks.getDetail.mockResolvedValue({ challengeId: null });
    const user = userEvent.setup();
    renderWithProviders(
      <UnitNotesBelow
        nodeId={12}
        onOpenImport={vi.fn()}
      />
    );
    await user.click(await screen.findByRole('button', { name: /풀이 열기/ }));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith('/dashboard/student/review')
    );
  });

  it('N6 풀이 카드와 점선 추가 카드에는 hover 로 들리는 효과가 없다', async () => {
    renderWithProviders(
      <UnitNotesBelow
        nodeId={12}
        onOpenImport={vi.fn()}
      />
    );
    await screen.findByRole('button', { name: /풀이 열기/ });
    expect(document.querySelector('.card-lift')).toBeNull();
  });
});
