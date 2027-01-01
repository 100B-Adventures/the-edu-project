import { useState } from 'react';

import type { ConceptNoteCommentViewState } from '@/entities/concept-note-comment';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  ConceptNoteCommentContainer,
  conceptNoteCommentErrorState,
} from './concept-note-comment-container';
import { ConceptNoteCommentPanel } from './concept-note-comment-panel';

const hookMocks = vi.hoisted(() => ({
  query: vi.fn(),
  mutation: vi.fn(),
  mutate: vi.fn(),
}));

vi.mock('../hooks/use-ai-consent', () => ({
  useAiConsent: () => ({ data: { granted: true }, isError: false }),
  useSetAiConsent: () => ({ mutate: vi.fn() }),
}));
vi.mock('../hooks/use-concept-note-comment', () => ({
  useConceptNoteComment: hookMocks.query,
  useGenerateConceptNoteComment: hookMocks.mutation,
}));

const response = (status: 'READY' | 'NOT_GENERATED' | 'IN_PROGRESS') => ({
  commentId: status === 'READY' ? 123 : null,
  pageId: 10,
  versionId: 20,
  versionNo: 1,
  status,
  budgetPool: 'PROGRAM' as const,
  remaining: status === 'IN_PROGRESS' ? 1 : 2,
  limit: 3,
  period: 'KST_DAY' as const,
  retryAllowed: status === 'NOT_GENERATED',
  summary: status === 'READY' ? '정의와 예시가 잘 이어져 있어요.' : null,
  strengths: status === 'READY' ? ['정의를 먼저 적었어요.'] : [],
  improvements: [],
  references: [],
  createdAt: status === 'READY' ? '2026-11-28T17:00:00' : null,
});

const apiError = (code: string) => ({
  isAxiosError: true,
  response: { data: { code } },
});

const readyState: ConceptNoteCommentViewState = {
  status: 'ready',
  access: { remaining: 2, limit: 3, periodLabel: '오늘' },
  content: {
    summary: '정의와 예시가 한 흐름으로 이어져 있어요.',
    strengths: [{ id: 's1', body: '정의를 먼저 적은 점이 좋아요.' }],
    improvements: [
      { id: 'i1', body: '평균변화율 예시를 하나 더 써 보세요.', pageNumber: 2 },
    ],
    references: [],
  },
};

describe('ConceptNoteCommentPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hookMocks.mutation.mockReturnValue({
      isPending: false,
      isError: false,
      mutate: hookMocks.mutate,
    });
  });

  test('처음에는 작은 AI 표식만 보이고 탭한 뒤 서버 권리와 의견을 펼친다', () => {
    const onPageSelect = vi.fn();
    render(
      <ConceptNoteCommentPanel
        state={readyState}
        onPageSelect={onPageSelect}
      />
    );

    expect(
      screen.queryByText('정의와 예시가 한 흐름으로 이어져 있어요.')
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 펼치기' }));

    expect(screen.getByText('오늘 2/3회 남음')).toBeInTheDocument();
    expect(
      screen.getByText('AI가 읽고 쓴 의견이라 틀릴 수 있어요.')
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '2쪽' }));
    expect(onPageSelect).toHaveBeenCalledWith(2);
  });

  test('실패 뒤 다시 요청해도 바깥 필기 입력을 지우지 않는다', () => {
    const retry = vi.fn();
    const Harness = () => {
      const [draft, setDraft] = useState('도함수 정의를 내 말로 정리한 필기');
      return (
        <>
          <textarea
            aria-label="개념노트 필기"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <ConceptNoteCommentPanel
            state={{
              status: 'error',
              message: 'AI 코멘트를 만들지 못했어요',
              retryAllowed: true,
              access: { remaining: 3, limit: 3, periodLabel: '오늘' },
            }}
            onRetry={retry}
          />
        </>
      );
    };

    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 펼치기' }));
    fireEvent.click(screen.getByRole('button', { name: '다시 요청' }));

    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('textbox', { name: '개념노트 필기' })).toHaveValue(
      '도함수 정의를 내 말로 정리한 필기'
    );
  });

  test('서버가 허용한 미생성 판은 사용자 클릭 뒤에만 첫 POST 요청을 위임한다', () => {
    const request = vi.fn();
    render(
      <ConceptNoteCommentPanel
        state={{
          status: 'not-generated',
          message: '저장한 노트에 AI 코멘트를 요청할 수 있어요',
          access: { remaining: 1, limit: 1, periodLabel: '무료 첫 노트' },
        }}
        onRequest={request}
      />
    );

    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 펼치기' }));
    expect(screen.getByText('무료 첫 노트 1/1회 남음')).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 요청' }));
    expect(request).toHaveBeenCalledTimes(1);
  });

  test('서버 IN_PROGRESS는 자동 polling이나 요청 버튼 없이 표시한다', () => {
    render(
      <ConceptNoteCommentPanel
        state={{
          status: 'in-progress',
          message: 'AI가 이 노트를 읽고 있어요. 자동으로 새로고침하지 않아요',
          access: { remaining: 2, limit: 3, periodLabel: '오늘' },
        }}
        onRequest={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 펼치기' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      '자동으로 새로고침하지 않아요'
    );
    expect(
      screen.queryByRole('button', { name: 'AI 코멘트 요청' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '다시 요청' })
    ).not.toBeInTheDocument();
  });

  test('서버가 요청 불가로 확정한 상태에는 재시도 버튼을 만들지 않는다', () => {
    render(
      <ConceptNoteCommentPanel
        state={{
          status: 'unavailable',
          message:
            '오늘 AI 코멘트 3번을 다 썼어요. 이 노트는 선생님이 먼저 봐요',
          access: { remaining: 0, limit: 3, periodLabel: '오늘' },
        }}
        onRetry={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 펼치기' }));

    expect(screen.getByText('오늘 0/3회 남음')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '다시 요청' })
    ).not.toBeInTheDocument();
  });

  test('container는 NOT_GENERATED와 서버 권리를 소비하고 명시 클릭 때만 POST한다', () => {
    hookMocks.query.mockReturnValue({
      data: response('NOT_GENERATED'),
      isPending: false,
      error: null,
    });

    render(
      <ConceptNoteCommentContainer
        pageId={10}
        versionId={20}
      />
    );

    expect(hookMocks.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 펼치기' }));
    expect(screen.getByText('오늘 2/3회 남음')).toBeInTheDocument();
    expect(hookMocks.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 요청' }));
    expect(hookMocks.mutate).toHaveBeenCalledWith({
      pageId: 10,
      versionId: 20,
    });
  });

  test('container는 IN_PROGRESS를 읽는 중으로만 표시하고 요청은 다시 보내지 않는다(다시 보기는 hook 이 맡는다)', () => {
    hookMocks.query.mockReturnValue({
      data: response('IN_PROGRESS'),
      isPending: false,
      error: null,
    });

    render(
      <ConceptNoteCommentContainer
        pageId={10}
        versionId={20}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 펼치기' }));

    expect(screen.getByRole('status')).toHaveTextContent(
      'AI가 이 노트를 읽고 있어요'
    );
    expect(hookMocks.mutate).not.toHaveBeenCalled();
  });

  test('무료와 프로그램 월 상한 오류는 서로 다른 후속 안내를 만든다', () => {
    const free = conceptNoteCommentErrorState(
      apiError('CONCEPT_NOTE_COMMENT_FREE_MONTHLY_BUDGET_EXHAUSTED')
    );
    const program = conceptNoteCommentErrorState(
      apiError('CONCEPT_NOTE_COMMENT_PROGRAM_MONTHLY_BUDGET_EXHAUSTED')
    );

    expect(free).toMatchObject({
      status: 'unavailable',
      message: expect.stringContaining('다음 달'),
    });
    expect(program).toMatchObject({
      status: 'unavailable',
      message: expect.stringContaining('선생님'),
    });
  });
});
