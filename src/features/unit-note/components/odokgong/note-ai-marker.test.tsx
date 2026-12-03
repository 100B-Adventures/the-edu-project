import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteAiMarker } from './note-ai-comment';

const state = vi.hoisted(() => ({ count: 1, waiting: false }));

vi.mock('@/features/concept-note-comment', () => ({
  ConceptNoteCommentContainer: () => null,
  useConceptNoteComment: () => ({
    data: { status: state.count ? 'READY' : 'NONE' },
  }),
}));
vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: { versions: vi.fn().mockResolvedValue([{ id: 7 }]) },
}));
vi.mock('@/features/unit-note/lib/ai-wait', () => ({
  isAiWaiting: () => state.waiting,
}));
vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: [{ id: 7 }] }),
}));

describe('종이 위 AI 표식', () => {
  it('T-AIM-1 코멘트가 있으면 AI 표식이 보이고 누르면 코멘트 카드로 내려간다', () => {
    const card = document.createElement('div');
    card.setAttribute('data-testid', 'note-ai-comment');
    const scroll = vi.fn();
    card.scrollIntoView = scroll;
    document.body.appendChild(card);
    render(
      <NoteAiMarker
        pageId={1}
        nodeId={2}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 보기' }));
    expect(scroll).toHaveBeenCalled();
  });

  it('T-AIM-2 코멘트도 생성 중도 아니면 표식이 없다', () => {
    state.count = 0;
    state.waiting = false;
    render(
      <NoteAiMarker
        pageId={1}
        nodeId={2}
      />
    );
    expect(screen.queryByTestId('note-ai-marker')).toBeNull();
  });
});
