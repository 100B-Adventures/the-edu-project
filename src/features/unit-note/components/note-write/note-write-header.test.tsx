import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteWriteHeader } from './note-write-header';
import { NoteWriteLessonBoard } from './note-write-lesson-board';

describe('디자인 QA ec42e91 노트 쓰기 머리·수업 칸(시안 note-view.html#new=1)', () => {
  it('1024 이상은 제목 줄과 쪽 칩 줄이 나뉜다(줄바꿈 자리가 칩 앞)', () => {
    render(
      <NoteWriteHeader
        title=""
        onTitleChange={vi.fn()}
        pageIndex={0}
        pageTotal={1}
        pageListOpen={false}
        onTogglePageList={vi.fn()}
        onFocus={vi.fn()}
        full={false}
        onToggleFull={vi.fn()}
      />
    );
    const gap = screen.getByTestId('note-meta-break');
    expect(gap.className).toContain('basis-full');
    expect(gap.className).toContain('order-2');
    expect(screen.getByTestId('note-page-list-toggle').className).toContain(
      'order-3'
    );
  });

  it('수업에서 배운 것은 날짜·제목·배운 내용 줄을 노란 점선 칸에 싣고 누름을 통과시킨다', () => {
    render(
      <NoteWriteLessonBoard
        date="11/17 "
        title="미분계수"
        summary="f′(a) 는 한 점의 기울기"
      />
    );
    const board = screen.getByTestId('note-write-lesson-board');
    expect(board).toHaveTextContent('11/17 수업에서 배운 것');
    expect(board).toHaveTextContent('f′(a) 는 한 점의 기울기');
    expect(board.className).toContain('pointer-events-none');
    expect(board.className).toContain('border-dashed');
  });
});
