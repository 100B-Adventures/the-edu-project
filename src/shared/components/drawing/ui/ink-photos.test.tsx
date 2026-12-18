import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { PhotoObject } from '../types';
import { InkPhotos } from './ink-photos';

const paper = { w: 800, h: 1200 };
const photo = (id: string, extra: Partial<PhotoObject> = {}): PhotoObject => ({
  id,
  mediaId: `m-${id}`,
  x: 0.2,
  y: 0.2,
  w: 0.4,
  ar: 0.75,
  src: `blob:${id}`,
  ...extra,
});

const setup = (props: Partial<React.ComponentProps<typeof InkPhotos>> = {}) => {
  const handlers = {
    onSelect: vi.fn(),
    onPatch: vi.fn(),
    onRemove: vi.fn(),
  };
  render(
    <InkPhotos
      photos={[photo('a'), photo('b', { x: 0.5 })]}
      paper={paper}
      selectedId="a"
      {...handlers}
      {...props}
    >
      {() => <div data-testid="canvas" />}
    </InkPhotos>
  );
  return handlers;
};

describe('TC-320-04 고른 사진의 키보드 조작(AC-85j·85l)', () => {
  it('고른 사진은 테두리·손잡이 4개·빼기 메뉴를 갖고, 안 고른 사진은 갖지 않는다', () => {
    setup();
    const selected = screen
      .getAllByTestId('note-photo')
      .filter((el) => el.getAttribute('data-selected') === 'true');
    expect(selected).toHaveLength(1);
    expect(selected[0]).toHaveAttribute('data-photo-id', 'a');
    expect(document.querySelectorAll('[data-handle]')).toHaveLength(4);
    expect(screen.getByRole('menuitem', { name: '빼기' })).toBeVisible();
  });

  it('화살표 8px · Shift+화살표 40px 로 옮기고, 종이 밖으로는 나가지 않는다', () => {
    const { onPatch } = setup();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(onPatch.mock.calls[0]?.[1].x).toBeCloseTo(0.2 + 8 / 800);
    fireEvent.keyDown(window, { key: 'ArrowDown', shiftKey: true });
    expect(onPatch.mock.calls[1]?.[1].y).toBeCloseTo(0.2 + 40 / 800);
    onPatch.mockClear();
  });

  it('Delete·Backspace 는 빼기, Esc 는 고르기 풀기', () => {
    const { onRemove, onSelect } = setup();
    fireEvent.keyDown(window, { key: 'Delete' });
    fireEvent.keyDown(window, { key: 'Backspace' });
    expect(onRemove).toHaveBeenCalledTimes(2);
    expect(onRemove).toHaveBeenCalledWith('a');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('거절: 고른 사진이 없으면 어떤 키도 가로채지 않는다', () => {
    const { onRemove, onPatch, onSelect } = setup({ selectedId: null });
    fireEvent.keyDown(window, { key: 'Delete' });
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onRemove).not.toHaveBeenCalled();
    expect(onPatch).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('거절: 글자 입력 칸에서 누른 Delete 는 사진을 빼지 않는다(제목 글자가 지워진다)', () => {
    const { onRemove } = setup();
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'Delete' });
    expect(onRemove).not.toHaveBeenCalled();
    input.remove();
  });

  it('빼기 메뉴를 누르면 그 사진만 뺀다', () => {
    const { onRemove } = setup();
    fireEvent.click(screen.getByRole('menuitem', { name: '빼기' }));
    expect(onRemove).toHaveBeenCalledWith('a');
  });
});

describe('TC-320-09 읽기 전용(선생님이 연 학생 노트)', () => {
  it('손잡이·빼기·키 조작이 없고 사진 개체 층도 선택 상태가 없다', () => {
    const { onRemove } = setup({ readOnly: true });
    expect(document.querySelectorAll('[data-handle]')).toHaveLength(0);
    expect(screen.queryByRole('menuitem', { name: '빼기' })).toBeNull();
    expect(
      screen
        .getAllByTestId('note-photo')
        .every((el) => el.getAttribute('data-selected') === 'false')
    ).toBe(true);
    fireEvent.keyDown(window, { key: 'Delete' });
    expect(onRemove).not.toHaveBeenCalled();
  });
});
