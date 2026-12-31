import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useStrokes } from '../model/use-strokes';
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

describe('SolutionDrawingPad 초안 읽기 실패', () => {
  const newStroke: Stroke = { ...savedStroke, id: 'new-stroke' };
  let ink: ReturnType<typeof useStrokes>;

  const Harness = ({ resetVersion = 0 }: { resetVersion?: number }) => {
    ink = useStrokes();
    return (
      <SolutionDrawingPad
        persistKey="level-solve:1"
        resetVersion={resetVersion}
        store={ink}
      />
    );
  };
  const wait = (ms: number) =>
    act(() => new Promise<void>((done) => setTimeout(done, ms)));

  beforeEach(() => {
    vi.clearAllMocks();
    storageMocks.loadPageStrokes.mockRejectedValue(new Error('read'));
    storageMocks.savePageStrokes.mockResolvedValue(undefined);
  });

  it('T-PAD-UNREAD-1 못 읽은 초안 칸은 빈 획으로 덮지 않고, 그 상태와 다시 읽기를 보인다', async () => {
    render(<Harness />);
    await wait(1100);

    expect(storageMocks.savePageStrokes).not.toHaveBeenCalled();
    expect(screen.getByTestId('pad-draft-unread')).toHaveTextContent(
      '이 기기에 남긴 초안을 읽지 못했어요.'
    );
    expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeEnabled();
  });

  it('T-PAD-UNREAD-2 못 읽은 동안 쓴 획은 다시 읽은 뒤 저장된 획 뒤에 붙어 저장된다', async () => {
    render(<Harness />);
    await wait(50);
    act(() => ink.addStroke(newStroke));
    await wait(1100);
    expect(storageMocks.savePageStrokes).not.toHaveBeenCalled();
    expect(ink.strokes.map((stroke) => stroke.id)).toEqual(['new-stroke']);

    storageMocks.loadPageStrokes.mockResolvedValue([savedStroke]);
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    // 다시 읽은 결과를 먼저 반영하고, 그 뒤의 자동 저장을 기다린다.
    await wait(50);
    await wait(1100);

    expect(ink.strokes.map((stroke) => stroke.id)).toEqual([
      'saved-stroke',
      'new-stroke',
    ]);
    expect(storageMocks.savePageStrokes).toHaveBeenLastCalledWith(
      'level-solve:1',
      0,
      [savedStroke, newStroke]
    );
    expect(screen.queryByTestId('pad-draft-unread')).toBeNull();
  });

  it('T-PAD-UNREAD-3 못 읽은 상태의 비우기(제출 뒤)는 보지 못한 초안을 지우지 않는다', async () => {
    const view = render(<Harness />);
    await wait(50);
    view.rerender(<Harness resetVersion={1} />);
    await wait(1100);

    expect(storageMocks.savePageStrokes).not.toHaveBeenCalled();
  });
});

describe('SolutionDrawingPad 늦게 읽힌 빈 초안', () => {
  const server: Stroke = { ...savedStroke, id: 'server' };
  const drawn: Stroke = { ...savedStroke, id: 'drawn' };
  let ink: ReturnType<typeof useStrokes>;
  const Harness = () => {
    ink = useStrokes();
    return (
      <SolutionDrawingPad
        persistKey="mvph-fix:1:1"
        initialStrokes={[server]}
        store={ink}
      />
    );
  };
  const wait = (ms: number) =>
    act(() => new Promise<void>((done) => setTimeout(done, ms)));

  it('T-PAD-UNREAD-4 못 읽은 동안 쓴 획은, 다시 읽었을 때 초안이 비어 있어도 서버 획을 덮지 않고 함께 저장된다', async () => {
    vi.clearAllMocks();
    storageMocks.savePageStrokes.mockResolvedValue(undefined);
    storageMocks.loadPageStrokes.mockRejectedValue(new Error('read'));
    render(<Harness />);
    await wait(50);
    act(() => ink.addStroke(drawn));
    // 자동 저장 때의 다시 읽기까지 실패한 뒤에 누른다.
    await wait(1100);

    storageMocks.loadPageStrokes.mockResolvedValue([]);
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    await wait(50);
    await wait(1100);

    expect(storageMocks.savePageStrokes).toHaveBeenLastCalledWith(
      'mvph-fix:1:1',
      0,
      [server, drawn]
    );
  });
});

describe('SolutionDrawingPad 초안 읽기의 빈틈', () => {
  const old: Stroke = { ...savedStroke, id: 'old' };
  const drawn: Stroke = { ...savedStroke, id: 'drawn' };
  let ink: ReturnType<typeof useStrokes>;
  const Harness = ({
    persistKey,
    reset = 0,
    shown = true,
  }: {
    persistKey: string;
    reset?: number;
    shown?: boolean;
  }) => {
    ink = useStrokes();
    return shown ? (
      <SolutionDrawingPad
        persistKey={persistKey}
        resetVersion={reset}
        store={ink}
      />
    ) : null;
  };
  const wait = (ms: number) =>
    act(() => new Promise<void>((done) => setTimeout(done, ms)));
  const saves = () => storageMocks.savePageStrokes.mock.calls;

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    storageMocks.savePageStrokes.mockResolvedValue(undefined);
  });

  it('T-PAD-SLOW-1 첫 읽기가 자동 저장 시간보다 늦고 비어 있어도, 그동안 쓴 획은 저장된다', async () => {
    storageMocks.loadPageStrokes.mockImplementation(
      () => new Promise((done) => setTimeout(() => done([]), 1000))
    );
    render(<Harness persistKey="slow" />);
    act(() => ink.addStroke(drawn));
    // act 가 끝나야 화면이 다시 그려지므로 읽기와 저장 시간을 나눠 기다린다.
    await wait(1200);
    await wait(1100);
    expect(saves().at(-1)).toEqual(['slow', 0, [drawn]]);
  });

  it('T-PAD-REMOUNT-1 못 읽은 채 패드가 다시 만들어져도 그 칸을 덮지 않는다', async () => {
    storageMocks.loadPageStrokes.mockRejectedValue(new Error('read'));
    const view = render(<Harness persistKey="remount" />);
    await wait(30);
    act(() => ink.addStroke(drawn));
    view.rerender(
      <Harness
        persistKey="remount"
        shown={false}
      />
    );
    view.rerender(<Harness persistKey="remount" />);
    await wait(1100);
    expect(saves()).toEqual([]);

    storageMocks.loadPageStrokes.mockResolvedValue([old]);
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    await wait(50);
    await wait(1100);
    expect(saves().at(-1)).toEqual(['remount', 0, [old, drawn]]);
  });

  it.each([
    ['이어 쓰기', [old, drawn]],
    ['지우기', [drawn]],
  ])(
    'T-PAD-CLEARED-1 못 읽은 채 비운 뒤 남은 옛 획은 말없이 깔지 않고 묻는다: %s',
    async (choice, expected) => {
      storageMocks.loadPageStrokes.mockRejectedValue(new Error('read'));
      const key = `cleared-${expected.length}`;
      const view = render(<Harness persistKey={key} />);
      await wait(30);
      view.rerender(
        <Harness
          persistKey={key}
          reset={1}
        />
      );
      view.unmount();

      storageMocks.loadPageStrokes.mockResolvedValue([old]);
      render(<Harness persistKey={key} />);
      await wait(30);
      expect(ink.strokes).toEqual([]);
      act(() => ink.addStroke(drawn));
      await wait(1100);
      // 묻는 중에도 옛 획은 지키고 새 획은 뒤에 남긴다.
      expect(saves().at(-1)).toEqual([key, 0, [old, drawn]]);

      fireEvent.click(screen.getByRole('button', { name: choice }));
      await wait(1100);
      expect(saves().at(-1)).toEqual([key, 0, expected]);
      expect(screen.queryByTestId('pad-draft-held')).toBeNull();
    }
  );

  const openHeld = async (key: string) => {
    window.localStorage.setItem(`stroke-draft-ask:${key}`, '1');
    storageMocks.loadPageStrokes.mockResolvedValue([old]);
    const view = render(<Harness persistKey={key} />);
    await wait(30);
    act(() => ink.addStroke(drawn));
    await wait(1100);
    expect(saves().at(-1)).toEqual([key, 0, [old, drawn]]);
    return view;
  };

  it('T-PAD-HELD-1 묻는 중에 쓴 획을 모두 지우면 초안에도 남지 않는다', async () => {
    await openHeld('held-erase');
    act(() => ink.clearStrokes());
    await wait(1100);
    expect(saves().at(-1)).toEqual(['held-erase', 0, [old]]);
  });

  it('T-PAD-HELD-2 묻는 중에 쓰고 낸 획은 초안에 남지 않는다', async () => {
    const view = await openHeld('held-reset');
    view.rerender(
      <Harness
        persistKey="held-reset"
        reset={1}
      />
    );
    await wait(1100);
    expect(saves().at(-1)).toEqual(['held-reset', 0, [old]]);
  });

  it('T-PAD-HELD-3 묻는 중에 패드가 다시 만들어져도 옛 필기를 덮지 않고 계속 묻는다', async () => {
    const view = await openHeld('held-remount');
    view.rerender(
      <Harness
        persistKey="held-remount"
        shown={false}
      />
    );
    view.rerender(<Harness persistKey="held-remount" />);
    await wait(30);
    await wait(1100);
    expect(screen.getByTestId('pad-draft-held')).toBeTruthy();
    expect(saves().at(-1)).toEqual(['held-remount', 0, [old, drawn]]);
  });
});

describe('SolutionDrawingPad 종이 높이', () => {
  it('더 높은 칸에서 쓴 획은 칸이 낮아져도 종이가 담는다', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500);
    storageMocks.loadPageStrokes.mockResolvedValue([
      {
        ...savedStroke,
        points: [{ x: 0.1, y: 0.9 }],
        layoutWidth: 500,
        layoutHeight: 800,
      },
    ]);
    render(
      <SolutionDrawingPad
        height={300}
        persistKey="height-test"
      />
    );
    await waitFor(() =>
      expect(
        parseInt(screen.getByTestId('solution-drawing-surface').style.height)
      ).toBeGreaterThanOrEqual(720)
    );
    vi.restoreAllMocks();
  });
});

describe('예전 풀이를 보는 동안 숨은 필기판', () => {
  const photo = { id: 'p', mediaId: 'm', x: 0.1, y: 0.1, w: 0.5, ar: 1 };
  const remove = vi.fn();
  const patch = vi.fn();
  const undo = vi.fn();
  const redo = vi.fn();
  const store = {
    strokes: [],
    photos: [photo],
    selectedPhotoId: 'p',
    selectPhoto: vi.fn(),
    undo,
    redo,
    undoCount: 0,
  } as unknown as React.ComponentProps<typeof SolutionDrawingPad>['store'];
  const pad = (inactive: boolean) => (
    <SolutionDrawingPad
      store={store}
      photoActions={{ patch, remove }}
      inactive={inactive}
    />
  );
  const press = () => {
    for (const key of ['Delete', 'Backspace', 'ArrowLeft', 'ArrowDown'])
      fireEvent.keyDown(window, { key });
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
    fireEvent.pointerDown(document.body);
  };

  it('[정상] 고른 사진이 있어도 키와 되돌리기가 지금 풀이를 바꾸지 않고, 돌아오면 다시 먹는다', async () => {
    const width = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(480);
    const view = render(pad(false));
    view.rerender(pad(true));
    press();
    for (const spy of [remove, patch, undo, redo, store!.selectPhoto])
      expect(spy).not.toHaveBeenCalled();

    view.rerender(pad(false));
    fireEvent.keyDown(window, { key: 'Delete' });
    expect(remove).toHaveBeenCalledWith('p');
    width.mockRestore();
  });
});
