import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteViewerHeader } from './note-viewer-header';

vi.mock('./note-title', () => ({
  NoteTitle: ({ className }: { className: string }) => (
    <h1 className={className}>제목</h1>
  ),
}));
vi.mock('./pin-head', () => ({ PinHead: () => null }));

const header = (dirty: boolean) => (
  <NoteViewerHeader
    teacher={false}
    title="수와 식"
    detail={{ title: '제목' } as never}
    nodeId={1}
    dirty={dirty}
    meta="3쪽"
    total={3}
    index={2}
    pageId={1}
    full={false}
    pinsHidden={false}
    onTogglePins={vi.fn()}
    onToggleFull={vi.fn()}
    onStep={vi.fn()}
  />
);

describe('노트 보기 머리 저장 표시', () => {
  it("T-NOTE-HEAD-1 저장 전에는 '자동 저장' 자리에 '저장 전'을 쓰고 줄 글자를 늘리지 않는다", () => {
    const { rerender } = render(header(false));
    expect(screen.getByTestId('note-meta').textContent).toBe(
      '편집 중 · 자동 저장 · 3쪽'
    );
    expect(screen.queryByTestId('note-dirty-chip')).toBeNull();

    rerender(header(true));
    expect(screen.getByTestId('note-meta').textContent).toBe(
      '편집 중 · 저장 전 · 3쪽'
    );
    expect(screen.getByTestId('note-dirty-chip').textContent).toBe('저장 전');
  });
});
