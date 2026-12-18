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
