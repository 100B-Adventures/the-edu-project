import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Stroke } from '../types';
import { SolutionDrawingPad } from './solution-drawing-pad';

const storageMocks = vi.hoisted(() => ({
  loadPageStrokes: vi.fn(),
  savePageStrokes: vi.fn(),
}));

vi.mock('../model/drawing-storage', () => storageMocks);

const savedStroke: Stroke = {
  id: 'saved-stroke',
  pageNumber: 0,
  points: [
    { x: 0.1, y: 0.1 },
    { x: 0.2, y: 0.2 },
  ],
  color: '#1a1a1a',
  size: 5,
  tool: 'pen',
};

describe('SolutionDrawingPad 선택적 reset 계약', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storageMocks.loadPageStrokes.mockResolvedValue([savedStroke]);
    storageMocks.savePageStrokes.mockResolvedValue(undefined);
  });

  it('정상: resetVersion이 바뀌면 실제 내부 획과 IndexedDB 초안을 함께 비운다', async () => {
    const onStrokesChange = vi.fn();
    const view = render(
      <SolutionDrawingPad
        persistKey="unit-note:12"
        resetVersion={0}
        onStrokesChange={onStrokesChange}
      />
    );

    await waitFor(() =>
      expect(onStrokesChange).toHaveBeenLastCalledWith([savedStroke])
    );
    expect(screen.getByLabelText('전체 지우기')).toBeEnabled();
    storageMocks.savePageStrokes.mockClear();

    view.rerender(
      <SolutionDrawingPad
        persistKey="unit-note:12"
        resetVersion={1}
        onStrokesChange={onStrokesChange}
      />
    );

    await waitFor(() =>
      expect(screen.getByLabelText('전체 지우기')).toBeDisabled()
    );
    await waitFor(() =>
      expect(storageMocks.savePageStrokes).toHaveBeenCalledWith(
        'unit-note:12',
        0,
        []
      )
    );
    expect(onStrokesChange).toHaveBeenLastCalledWith([]);
  });

  it('회귀: resetVersion을 쓰지 않는 기존 호출자는 복원한 획을 유지한다', async () => {
    const onStrokesChange = vi.fn();
    const view = render(
      <SolutionDrawingPad
        persistKey="open-challenge:31"
        onStrokesChange={onStrokesChange}
      />
    );

    await waitFor(() =>
      expect(onStrokesChange).toHaveBeenLastCalledWith([savedStroke])
    );
    storageMocks.savePageStrokes.mockClear();

    view.rerender(
      <SolutionDrawingPad
        persistKey="open-challenge:31"
        className="existing-caller"
        onStrokesChange={onStrokesChange}
      />
    );

    expect(screen.getByLabelText('전체 지우기')).toBeEnabled();
    expect(storageMocks.savePageStrokes).not.toHaveBeenCalledWith(
      'open-challenge:31',
      0,
      []
    );
  });

  it('경합: reset 뒤 늦게 끝난 IndexedDB 복원이 저장 전 획을 되살리지 않는다', async () => {
    let finishRestore: (strokes: Stroke[]) => void = () => undefined;
    storageMocks.loadPageStrokes.mockImplementation(
      () =>
        new Promise<Stroke[]>((resolve) => {
          finishRestore = resolve;
        })
    );
    const onStrokesChange = vi.fn();
    const view = render(
      <SolutionDrawingPad
        persistKey="unit-note:12"
        resetVersion={0}
        onStrokesChange={onStrokesChange}
      />
    );

    view.rerender(
      <SolutionDrawingPad
        persistKey="unit-note:12"
        resetVersion={1}
        onStrokesChange={onStrokesChange}
      />
    );
    await act(async () => finishRestore([savedStroke]));

    await waitFor(() =>
      expect(storageMocks.savePageStrokes).toHaveBeenCalledWith(
        'unit-note:12',
        0,
        []
      )
    );
    expect(screen.getByLabelText('전체 지우기')).toBeDisabled();
    expect(onStrokesChange).toHaveBeenLastCalledWith([]);
  });
});

describe('좁은 화면에서 붙인 사진', () => {
  it('[정상] 사진이 종이 높이보다 아래면 종이를 늘려 자르지 않는다', async () => {
    const width = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(480);
    const store = {
      strokes: [],
      photos: [{ id: 'p', mediaId: 'm', x: 0.1, y: 1, w: 0.5, ar: 1 }],
      selectedPhotoId: null,
      undoCount: 0,
    } as unknown as React.ComponentProps<typeof SolutionDrawingPad>['store'];
    render(
      <SolutionDrawingPad
        height={600}
        store={store}
      />
    );
    await waitFor(() =>
      expect(screen.getByTestId('solution-drawing-surface')).toHaveStyle({
        height: '720px',
      })
    );
    width.mockRestore();
  });
});
