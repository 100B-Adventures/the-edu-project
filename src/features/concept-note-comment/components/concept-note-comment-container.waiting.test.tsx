import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ConceptNoteCommentContainer } from './concept-note-comment-container';

const hooks = vi.hoisted(() => ({ data: undefined as unknown }));
vi.mock('../hooks/use-concept-note-comment', () => ({
  useConceptNoteComment: () => ({
    data: hooks.data,
    isPending: false,
    error: null,
  }),
  useGenerateConceptNoteComment: () => ({
    mutate: vi.fn(),
    isPending: false,
    isError: false,
  }),
}));

vi.mock('../hooks/use-ai-consent', () => ({
  useAiConsent: () => ({ data: { granted: true }, isError: false }),
  useSetAiConsent: () => ({ mutate: vi.fn() }),
}));

const notGenerated = {
  status: 'NOT_GENERATED',
  pageId: 1,
  versionId: 2,
  versionNo: 1,
  budgetPool: 'FREE',
  remaining: 1,
  limit: 1,
  period: 'ACCOUNT_FIRST_NOTE',
  retryAllowed: true,
};

describe('AI 코멘트 컨테이너: 방금 저장한 직후', () => {
  it('T-AIWAIT-2 waiting 이면 아직 안 만든 상태도 "AI가 이 판을 읽고 있어요" 로 보인다', () => {
    hooks.data = notGenerated;
    render(
      <ConceptNoteCommentContainer
        pageId={1}
        versionId={2}
        waiting
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 펼치기' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      'AI가 이 판을 읽고 있어요'
    );
    expect(screen.queryByText('AI 코멘트 요청')).toBeNull();
  });
});
