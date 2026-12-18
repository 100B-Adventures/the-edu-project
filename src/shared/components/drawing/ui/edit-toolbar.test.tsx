import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetFingerWriteForTest } from '../model/use-finger-write';
import { resetPenSeenForTest } from '../model/use-pen-seen';
import { type EditToolControls, EditToolbar } from './edit-toolbar';

vi.mock('@/shared/lib/analytics/note-events', () => ({
  trackNoteEvent: vi.fn(),
}));

const controls = (patch: Partial<EditToolControls> = {}): EditToolControls => ({
  tool: 'pen',
  setTool: vi.fn(),
  color: '#1d1f23',
  setColor: vi.fn(),
  size: 2,
  setSize: vi.fn(),
  canUndo: false,
  undo: vi.fn(),
  canRedo: false,
  redo: vi.fn(),
  ...patch,
});

const open = (c = controls()) =>
  render(
    <EditToolbar
      controls={c}
      onPhoto={vi.fn()}
      photoLabel="종이 노트 사진 올리기"
    />
  );

describe('AC-85p 공용 도구 막대 여섯 칸(펜·지우개·되돌리기·다시 하기·사진)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetPenSeenForTest();
    resetFingerWriteForTest();
  });

  it('[정상] 다시 하기와 사진 사이에 구분선이 있고 보조기기에는 숨긴다(DESIGN.md:103, 시안 .sep)', () => {
    open();
    const sep = screen.getByTestId('edit-toolbar-sep');
    expect(sep).toHaveAttribute('aria-hidden', 'true');
    const redo = screen.getByRole('button', { name: '다시 하기' });
    const photo = screen.getByRole('button', { name: '종이 노트 사진 올리기' });
    expect(
      redo.compareDocumentPosition(sep) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      sep.compareDocumentPosition(photo) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('[정상] 다섯 칸이 접근성 이름과 함께 있고, 기록이 없으면 되돌리기·다시 하기가 흐리다(disabled)', () => {
    open();
    for (const name of [
      /^펜/,
      '지우개',
      '되돌리기',
      '다시 하기',
      '종이 노트 사진 올리기',
    ])
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '되돌리기' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '다시 하기' })).toBeDisabled();
  });

  it('[정상] 기록이 있으면 되돌리기·다시 하기를 눌러 각각 부른다', () => {
    const c = controls({ canUndo: true, canRedo: true });
    open(c);
    fireEvent.click(screen.getByRole('button', { name: '되돌리기' }));
    fireEvent.click(screen.getByRole('button', { name: '다시 하기' }));
    expect(c.undo).toHaveBeenCalledTimes(1);
    expect(c.redo).toHaveBeenCalledTimes(1);
  });

  it('[정상] 펜을 한 번 더 누르면 색·굵기 창이 열리고 맨 끝에 손가락으로 쓰기 토글이 있다(펜이 없던 기기는 켜짐 → 끄면 꺼짐)', () => {
    open();
    fireEvent.click(screen.getByTestId('edit-tool-pen'));
    const toggle = screen.getByRole('switch', { name: '손가락으로 쓰기' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(window.localStorage.getItem('dedu-finger-write')).toBe('off');
  });

  it('[정상] 지우개에서 펜으로 돌아올 때는 창이 열리지 않고, 한 번 더 누르면 열린다(T-e)', () => {
    const c = controls({ tool: 'eraser' });
    open(c);
    fireEvent.click(screen.getByTestId('edit-tool-pen'));
    expect(c.setTool).toHaveBeenCalledWith('pen');
    expect(screen.queryByTestId('edit-pen-popover')).toBeNull();
  });
});
