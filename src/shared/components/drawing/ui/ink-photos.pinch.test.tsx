import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { loadPhotoBitmap } from '../lib/load-photo-image';
import type { PhotoObject } from '../types';
import { InkPhotos } from './ink-photos';

const photo: PhotoObject = {
  id: 'p1',
  src: 'data:image/png;base64,',
  mediaId: 'm1',
  x: 0.25,
  y: 0.25,
  w: 0.4,
  ar: 0.75,
};

beforeAll(() => {
  class TestPointerEvent extends MouseEvent {
    readonly pointerId: number;
    readonly pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? '';
    }
  }
  vi.stubGlobal('PointerEvent', TestPointerEvent);
});

describe('고른 사진 두 손가락 벌리기', () => {
  it('벌린 만큼 가운데를 두고 커진다', () => {
    const onPatch = vi.fn();
    render(
      <InkPhotos
        photos={[photo]}
        paper={{ w: 1000, h: 1400 }}
        selectedId="p1"
        onSelect={vi.fn()}
        onPatch={onPatch}
        onRemove={vi.fn()}
      >
        {() => null}
      </InkPhotos>
    );
    const group = screen.getByRole('group', { name: '고른 사진' });
    const at = (pointerId: number, clientX: number) => ({
      pointerId,
      clientX,
      clientY: 300,
      pointerType: 'touch',
    });
    fireEvent.pointerDown(group, at(1, 400));
    fireEvent.pointerDown(group, at(2, 500));
    fireEvent.pointerMove(group, at(2, 550));
    fireEvent.pointerUp(group, at(2, 550));
    fireEvent.pointerUp(group, at(1, 400));
    expect(onPatch).toHaveBeenCalledTimes(1);
    const after = onPatch.mock.calls[0]![1];
    expect(after.w).toBeCloseTo(0.6);
    expect(after.x).toBeCloseTo(0.15);
  });
});

describe('저장한 사진 다시 읽기', () => {
  it('원격 사진은 화면 캐시를 다시 쓰지 않고 새로 받는다', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(),
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({}));
    await loadPhotoBitmap({ ...photo, src: 'https://cdn.example/p.jpg' });
    expect(fetchMock).toHaveBeenCalledWith('https://cdn.example/p.jpg', {
      cache: 'reload',
    });
  });
});
