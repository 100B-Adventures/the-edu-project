import { useState } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  NoteAiComment,
  NoteAiMarker,
  NoteKeywordMapLink,
} from './note-ai-comment';

const state = vi.hoisted(() => ({ count: 1, waiting: false }));

vi.mock('@/features/concept-note-comment', async () => {
  const { ConceptNoteCommentPanel: Panel } = await import(
    '@/features/concept-note-comment/components/concept-note-comment-panel'
  );
  return {
    // 진짜 패널을 쓴다: 표식 신호가 와야 카드 안 'AI 코멘트' 가 보이는지 본다.
    ConceptNoteCommentContainer: ({ openSignal }: { openSignal?: number }) => (
      <Panel
        state={{
          status: 'in-progress',
          message: 'AI가 이 판을 읽고 있어요',
          access: { remaining: 2, limit: 3, periodLabel: '오늘' },
        }}
        openSignal={openSignal}
      />
    ),
    useConceptNoteComment: () => ({
      data: { status: state.count ? 'READY' : 'NONE' },
    }),
  };
});
vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: { versions: vi.fn().mockResolvedValue([{ id: 7 }]) },
}));
vi.mock('@/features/unit-note/lib/ai-wait', () => ({
  isAiWaiting: () => state.waiting,
}));
vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: [{ id: 7 }] }),
}));

const Harness = () => {
  const [tick, setTick] = useState(0);
  return (
    <>
      <NoteAiMarker
        pageId={1}
        nodeId={2}
        onOpen={() => setTick((n) => n + 1)}
      />
      <NoteAiComment
        pageId={1}
        nodeId={2}
        openSignal={tick}
      />
    </>
  );
};

describe('종이 위 AI 표식 -> 코멘트 카드', () => {
  it('T-AIM-1 표식을 누르면 카드가 펼쳐져 AI 코멘트 제목이 보이고 그 자리로 스크롤한다', async () => {
    const scroll = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scroll;
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
      cb();
      return 1;
    });
    render(<Harness />);
    expect(screen.queryByRole('heading', { name: 'AI 코멘트' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'AI 코멘트 보기' }));
    expect(screen.getByRole('heading', { name: 'AI 코멘트' })).toBeTruthy();
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('T-AIM-2 코멘트도 생성 중도 아니면 표식이 없다', () => {
    state.count = 0;
    state.waiting = false;
    render(
      <NoteAiMarker
        pageId={1}
        nodeId={2}
        onOpen={() => undefined}
      />
    );
    expect(screen.queryByTestId('note-ai-marker')).toBeNull();
  });

  it('T-AIM-3 노트 보기에 개념 후보 확인 링크가 가장 새 판으로 걸린다', () => {
    render(<NoteKeywordMapLink pageId={1} />);
    expect(
      screen.getByRole('link', { name: '이 판의 개념 후보 확인' })
    ).toHaveAttribute('href', '/learning/keyword-map?pageId=1&versionId=7');
  });
});
