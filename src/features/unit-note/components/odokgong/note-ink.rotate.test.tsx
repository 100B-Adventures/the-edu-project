import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type NoteInk, NoteInkLayer } from './note-ink';

const paper = { width: 640, height: 440 };
let measure = () => {};

describe('노트 필기 층: 쓰는 중에 화면 돌리기', () => {
  beforeEach(() => {
    class TestPointerEvent extends MouseEvent {
      readonly pointerId: number;
      readonly pointerType: string;
      readonly pressure: number;

      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
        this.pointerType = init.pointerType ?? '';
        this.pressure = init.pressure ?? 0;
      }
    }
    vi.stubGlobal('PointerEvent', TestPointerEvent);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          measure = callback;
        }
        observe() {}
        disconnect() {}
      }
    );
    for (const name of ['width', 'height'] as const) {
      vi.spyOn(
        HTMLElement.prototype,
        name === 'width' ? 'clientWidth' : 'clientHeight',
        'get'
      ).mockImplementation(() => paper[name]);
    }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(
      HTMLCanvasElement.prototype,
      'getBoundingClientRect'
    ).mockImplementation(() => ({ left: 0, top: 0, ...paper }) as DOMRect);
    Object.assign(HTMLCanvasElement.prototype, {
      setPointerCapture: vi.fn(),
      releasePointerCapture: vi.fn(),
      hasPointerCapture: vi.fn(() => true),
    });
  });

  afterEach(() => {
    Object.assign(paper, { width: 640, height: 440 });
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('돌려서 종이 크기가 바뀌어도 쓰던 획이 남고 저장된다', () => {
    const add = vi.fn();
    const ink = {
      paperRef: { current: null },
      revision: 0,
      strokes: [],
      photos: [],
      photoUrls: {},
      selectedPhotoId: null,
      selectPhoto: vi.fn(),
      photoActions: { patch: vi.fn(), remove: vi.fn() },
      tool: 'pen',
      color: '#1a1a1a',
      size: 3,
      locked: false,
      add,
      erase: vi.fn(),
      commitErase: vi.fn(),
      onInputStart: vi.fn(),
    } as unknown as NoteInk;
    const view = render(
      <NoteInkLayer
        ink={ink}
        writing
      />
    );
    const canvas = view.container.querySelector('canvas')!;
    const at = { pointerId: 1, pointerType: 'pen', pressure: 0.5 };
    fireEvent.pointerDown(canvas, {
      ...at,
      buttons: 1,
      clientX: 64,
      clientY: 44,
    });

    Object.assign(paper, { width: 440, height: 640 });
    act(() => measure());
    fireEvent.pointerUp(view.container.querySelector('canvas')!, {
      ...at,
      clientX: 320,
      clientY: 220,
    });

    expect(add).toHaveBeenCalledTimes(1);
    const stroke = add.mock.calls[0]![0];
    expect([stroke.layoutWidth, stroke.layoutHeight]).toEqual([640, 440]);
    expect(stroke.points[0]).toMatchObject({ x: 0.1, y: 0.1 });
  });
});
