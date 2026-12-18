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
  total: 1,
  index: 0,
  pageId: 5,
  full: false,
  pinsHidden: false,
  onTogglePins: () => {},
  onToggleFull: () => {},
  onStep: () => {},
} as unknown as Parameters<typeof NoteViewerHeader>[0];

describe('T-ADDPAGE 노트 상세 쪽 추가(12-19 C12, 시안 밖 추가)', () => {
  it('T-ADDPAGE1 학생에게는 쪽 추가 단추가 있고 누르면 부른다(쪽이 1장이어도)', async () => {
    const onAddPage = vi.fn();
    render(
      <NoteViewerHeader
        {...base}
        onAddPage={onAddPage}
      />
    );
    await userEvent.click(screen.getByTestId('note-add-page'));
    expect(onAddPage).toHaveBeenCalledTimes(1);
  });
  it('T-ADDPAGE2 거절: 선생님 읽기 화면에는 쪽 추가가 없다', () => {
    render(
      <NoteViewerHeader
        {...base}
        teacher
        onAddPage={() => {}}
      />
    );
    expect(screen.queryByTestId('note-add-page')).toBeNull();
  });
});
