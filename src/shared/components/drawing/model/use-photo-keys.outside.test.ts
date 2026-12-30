import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PhotoObject } from '../types';
import { usePhotoKeys } from './use-photo-keys';

const photo: PhotoObject = {
  id: 'p1',
  mediaId: 'm1',
  x: 0.1,
  y: 0.1,
  w: 0.6,
  ar: 0.75,
};

const setup = () => {
  const onSelect = vi.fn();
  renderHook(() =>
    usePhotoKeys({
      selected: photo,
      paper: { w: 800, h: 1000 },
      enabled: true,
      onSelect,
      onPatch: vi.fn(),
      onRemove: vi.fn(),
    })
  );
  return onSelect;
};

const press = (el: Element) =>
  el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));

describe('PR-4 고른 사진 바깥 누름 (A303 1056, TC-320-15)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('TC-320-15a 노트 머리 글자 같은 빈 자리를 누르면 고르기가 풀린다', () => {
    const onSelect = setup();
    document.body.innerHTML = '<h1 id="head">개념노트 제목</h1>';
    press(document.getElementById('head')!);
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('필기 칸 누름은 여기서 풀지 않는다(캔버스가 풀고 그 누름에는 획이 없다)', () => {
    const onSelect = setup();
    document.body.innerHTML = '<canvas id="c" data-drawing-surface></canvas>';
    press(document.getElementById('c')!);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('TC-320-15b 거절: 고른 사진·손잡이·단추·알림을 누르면 고르기가 그대로다', () => {
    const onSelect = setup();
    document.body.innerHTML = `
      <div data-testid="note-photo-selection"><i id="h" data-handle="se"></i></div>
      <button id="undo"><span id="inner">되돌리기</span></button>
      <div class="Toastify"><p id="toast">사진을 붙였어요</p></div>`;
    for (const id of ['h', 'inner', 'toast'])
      press(document.getElementById(id)!);
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe('TC-320-15c 고른 사진의 키는 창 단위 키 처리(노트 ←→ 쪽 넘김)로 번지지 않는다', () => {
  it('화살표·Delete 는 window 의 다른 keydown 처리기에 닿지 않고, 고른 사진이 없으면 그대로 닿는다', () => {
    const received: string[] = [];
    const listener = (event: KeyboardEvent) => received.push(event.key);
    window.addEventListener('keydown', listener);
    const onPatch = vi.fn();
    const onRemove = vi.fn();
    const { rerender, unmount } = renderHook(
      (props: { selected: PhotoObject | null }) =>
        usePhotoKeys({
          selected: props.selected,
          paper: { w: 800, h: 1000 },
          enabled: true,
          onSelect: vi.fn(),
          onPatch,
          onRemove,
        }),
      { initialProps: { selected: photo as PhotoObject | null } }
    );
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }));
    expect(onPatch).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(received).toEqual([]);
    rerender({ selected: null });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    expect(received).toEqual(['ArrowLeft']);
    window.removeEventListener('keydown', listener);
    unmount();
  });
});
