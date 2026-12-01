import { ConceptNotePanel } from '@/features/edit-shell/components/concept-note-panel';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNoteSearch: () => ({
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    data: {
      items: [
        {
          noteId: 1,
          pageId: 77,
          title: '이차함수 정리',
          nodeName: '이차함수',
          matchedIn: 'TITLE',
          thumbMediaUrl: null,
          revisionCount: 2,
          relatedToChallenge: true,
        },
      ],
      page: 0,
      hasNext: false,
    },
  }),
}));

describe('대조표 #18 개념노트 창 항목 → 창 안 상세·‹ 목록', () => {
  it('T-GAP-18 항목을 누르면 창 안에서 상세가 열리고 ‹ 목록으로 돌아온다', async () => {
    const user = userEvent.setup();
    renderWithQuery(<ConceptNotePanel challengeId={4012} />);
    await user.click(screen.getByTestId('concept-note-item-77'));
    expect(screen.getByTestId('concept-note-detail')).toHaveTextContent(
      '이차함수 정리'
    );
    await user.click(screen.getByTestId('concept-note-back'));
    expect(screen.getByTestId('concept-note-item-77')).toBeVisible();
  });
});
