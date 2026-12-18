import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { NoteViewerHeader } from './note-viewer-header';

vi.mock('./note-title', () => ({ NoteTitle: () => <span /> }));
vi.mock('./pin-head', () => ({ PinHead: () => <span /> }));

const base = {
  teacher: false,
  title: '수와 식',
  detail: { nodeId: 1, pages: [], title: null },
  nodeId: 1,
  dirty: false,
  meta: '1쪽',
  total: 3,
  index: 0,
  pageId: 5,
  full: false,
  pinsHidden: false,
  onTogglePins: () => {},
  onToggleFull: () => {},
  onStep: () => {},
} as unknown as Parameters<typeof NoteViewerHeader>[0];

describe('T-PAGELIST 머리 쪽 번호가 쪽 목록을 연다(A327)', () => {
  it('T-PAGELIST1 학생이 "1 / 3쪽" 을 누르면 목록 토글을 부른다', async () => {
    const onToggle = vi.fn();
    render(
      <NoteViewerHeader
        {...base}
        onTogglePageList={onToggle}
      />
    );
    await userEvent.click(screen.getByTestId('note-page-list-toggle'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('note-page-list-toggle')).toHaveTextContent(
      '1 / 3쪽'
    );
  });
  it('T-PAGELIST2 거절: 선생님 읽기 화면에는 쪽 번호 단추가 없다', () => {
    render(
      <NoteViewerHeader
        {...base}
        teacher
        onTogglePageList={() => {}}
      />
    );
    expect(screen.queryByTestId('note-page-list-toggle')).toBeNull();
  });
});
