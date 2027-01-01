import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConceptNoteCommentContainer } from './concept-note-comment-container';

const hooks = vi.hoisted(() => ({
  data: undefined as unknown,
  granted: true,
}));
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
  useAiConsent: () => ({ data: { granted: hooks.granted }, isError: false }),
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
  it('T-AIWAIT-2 waiting 이면 아직 안 만든 상태도 "AI가 이 노트를 읽고 있어요" 로 보인다', () => {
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
      'AI가 이 노트를 읽고 있어요'
    );
    expect(screen.queryByText('AI 코멘트 요청')).toBeNull();
  });
});

describe('AI 코멘트 컨테이너: 설정을 끈 학생', () => {
  const open = (data: unknown) => {
    hooks.data = data;
    hooks.granted = false;
    render(
      <ConceptNoteCommentContainer
        pageId={1}
        versionId={2}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 펼치기' }));
  };
  afterEach(() => {
    hooks.granted = true;
  });

  it('T-AICON-CARD-1 켜도 쓸 수 없는 노트는 켜기 안내 대신 그 이유를 보인다', () => {
    open({ ...notGenerated, remaining: 0, retryAllowed: false });
    expect(screen.getByRole('alert')).toHaveTextContent(
      '무료 AI 의견은 첫 개념노트를 처음 저장한 내용에만 한 번'
    );
    expect(screen.queryByTestId('ai-consent-prompt')).toBeNull();
  });

  it('T-AICON-CARD-2 거절: 켜면 쓸 수 있는 노트는 그대로 켜기 안내를 보인다', () => {
    open(notGenerated);
    expect(screen.getByTestId('ai-consent-prompt')).toBeInTheDocument();
  });
});
