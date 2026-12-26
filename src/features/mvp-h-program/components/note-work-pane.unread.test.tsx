import type { Stroke } from '@/shared/components/drawing';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NoteWorkPane } from './note-work-pane';

const storage = vi.hoisted(() => ({
  loadPageStrokes: vi.fn(),
  savePageStrokes: vi.fn(),
}));
vi.mock('@/shared/components/drawing/model/drawing-storage', () => storage);
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: { id: 7 } }),
}));

const stroke = (id: string): Stroke => ({
  id,
  pageNumber: 0,
  points: [
    { x: 0.1, y: 0.1 },
    { x: 0.2, y: 0.2 },
  ],
  color: '#111111',
  size: 3,
  tool: 'pen',
});
vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  DrawingCanvas: ({ onStrokeAdd }: { onStrokeAdd: (s: Stroke) => void }) => (
    <button
      type="button"
      onClick={() => onStrokeAdd(stroke('new'))}
    >
      긋기
    </button>
  ),
}));

const wait = (ms: number) =>
  act(() => new Promise<void>((done) => setTimeout(done, ms)));

beforeEach(() => {
  vi.clearAllMocks();
  storage.savePageStrokes.mockResolvedValue(undefined);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('58일 노트 칸의 초안 읽기 실패', () => {
  it('T-P58-UNREAD-1 못 읽으면 알리고, 그동안 쓴 획은 다시 읽은 뒤 저장된 획 뒤에 붙어 저장된다', async () => {
    storage.loadPageStrokes.mockRejectedValue(new Error('read'));
    render(
      <NoteWorkPane
        dayNo={16}
        label="16일차"
        onStrokesChange={vi.fn()}
        onSubmit={vi.fn()}
        submitting={false}
        submitted={false}
        ready
        tags={[]}
        onTagClick={vi.fn()}
        onCamera={vi.fn()}
      />
    );
    await wait(50);
    expect(screen.getByTestId('pad-draft-unread')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '긋기' }));
    await wait(1100);
    expect(storage.savePageStrokes).not.toHaveBeenCalled();

    storage.loadPageStrokes.mockResolvedValue([stroke('saved')]);
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    await wait(50);
    await wait(1100);
    expect(storage.savePageStrokes).toHaveBeenLastCalledWith(
      'p58-day:7:16',
      0,
      [stroke('saved'), stroke('new')]
    );
    expect(screen.queryByTestId('pad-draft-unread')).toBeNull();
  });
});
