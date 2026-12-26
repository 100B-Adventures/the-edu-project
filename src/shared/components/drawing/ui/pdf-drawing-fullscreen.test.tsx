import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Stroke } from '../types';
import { PdfDrawingFullscreen } from './pdf-drawing-fullscreen';

const storage = vi.hoisted(() => ({
  loadPageStrokes: vi.fn(),
  savePageStrokes: vi.fn(),
}));
vi.mock('../model/drawing-storage', () => storage);
vi.mock('../utils/export-pdf', () => ({ exportPdf: vi.fn() }));
vi.mock('./drawing-toolbar', () => ({ DrawingToolbar: () => null }));
vi.mock('./pdf-panel', () => ({ PdfPanel: () => null }));

const stroke = (id: string, pageNumber: number): Stroke => ({
  id,
  pageNumber,
  points: [
    { x: 0.1, y: 0.1 },
    { x: 0.2, y: 0.2 },
  ],
  color: '#1a1a1a',
  size: 4,
  tool: 'pen',
});
vi.mock('./pdf-drawing-overlay', () => ({
  PdfDrawingOverlay: (props: {
    strokes: Stroke[];
    onStrokeAdd: (s: Stroke) => void;
    onStrokeErase: (ids: string[]) => void;
    onLoadSuccess: (pages: number) => void;
  }) => (
    <div>
      <output data-testid="ids">{props.strokes.map((s) => s.id).join()}</output>
      <button
        type="button"
        onClick={() => props.onLoadSuccess(3)}
      >
        세 쪽
      </button>
      <button
        type="button"
        onClick={() => props.onStrokeAdd(stroke('new', 0))}
      >
        긋기
      </button>
      <button
        type="button"
        onClick={() => props.onStrokeErase(props.strokes.map((s) => s.id))}
      >
        다 지우기
      </button>
    </div>
  ),
}));

const wait = (ms: number) =>
  act(() => new Promise<void>((done) => setTimeout(done, ms)));

describe('PDF 필기 전체 화면의 초안 읽기 실패', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storage.savePageStrokes.mockResolvedValue(undefined);
  });

  it('T-PDF-UNREAD-1 다음 쪽을 못 읽으면 앞 쪽 획을 남기지 않고 저장을 잠근다. 다시 읽으면 새 획이 뒤에 붙는다', async () => {
    storage.loadPageStrokes.mockImplementation((_id: string, page: number) =>
      page === 1
        ? Promise.resolve([stroke('one', 1)])
        : Promise.reject(new Error('read'))
    );
    render(
      <PdfDrawingFullscreen
        documentId="doc"
        onClose={vi.fn()}
      />
    );
    await wait(20);
    fireEvent.click(screen.getByRole('button', { name: '세 쪽' }));
    fireEvent.change(screen.getByRole('spinbutton'), {
      target: { value: '2' },
    });
    await wait(20);
    expect(screen.getByTestId('ids').textContent).toBe('');

    fireEvent.click(screen.getByRole('button', { name: '긋기' }));
    await wait(900);
    expect(storage.savePageStrokes).not.toHaveBeenCalled();
    expect(screen.getByTestId('pad-draft-unread')).toBeTruthy();

    storage.loadPageStrokes.mockResolvedValue([stroke('two', 2)]);
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    await wait(20);
    await wait(900);
    expect(storage.savePageStrokes).toHaveBeenLastCalledWith('doc', 2, [
      stroke('two', 2),
      stroke('new', 2),
    ]);
  });

  it('T-PDF-UNREAD-2 못 읽은 쪽에 쓴 획은 쪽을 옮겼다 돌아와도 남고, 다시 읽으면 저장본 뒤에 저장된다', async () => {
    storage.loadPageStrokes.mockImplementation((_id: string, page: number) =>
      page === 1
        ? Promise.resolve([stroke('one', 1)])
        : Promise.reject(new Error('read'))
    );
    render(
      <PdfDrawingFullscreen
        documentId="doc"
        onClose={vi.fn()}
      />
    );
    const goto = async (page: string) => {
      fireEvent.change(screen.getByRole('spinbutton'), {
        target: { value: page },
      });
      await wait(20);
    };
    await wait(20);
    fireEvent.click(screen.getByRole('button', { name: '세 쪽' }));
    await goto('2');
    fireEvent.click(screen.getByRole('button', { name: '긋기' }));
    expect(screen.getByTestId('pad-draft-unread').textContent).toContain(
      '닫으면'
    );
    await goto('1');
    expect(screen.getByTestId('ids').textContent).toBe('one');
    storage.loadPageStrokes.mockResolvedValue([stroke('two', 2)]);
    await goto('2');
    expect(screen.getByTestId('ids').textContent).toBe('two,new');
    expect(storage.savePageStrokes).toHaveBeenLastCalledWith('doc', 2, [
      stroke('two', 2),
      stroke('new', 2),
    ]);
  });

  it('T-PDF-UNREAD-3 못 읽은 쪽에서 없앤 획은 쪽을 옮겼다 돌아와도 다시 나오지 않는다', async () => {
    storage.loadPageStrokes.mockImplementation((_id: string, page: number) =>
      page === 1 ? Promise.resolve([]) : Promise.reject(new Error('read'))
    );
    render(
      <PdfDrawingFullscreen
        documentId="doc"
        onClose={vi.fn()}
      />
    );
    const goto = async (page: string) => {
      fireEvent.change(screen.getByRole('spinbutton'), {
        target: { value: page },
      });
      await wait(20);
    };
    await wait(20);
    fireEvent.click(screen.getByRole('button', { name: '세 쪽' }));
    await goto('2');
    fireEvent.click(screen.getByRole('button', { name: '긋기' }));
    await goto('1');
    await goto('2');
    expect(screen.getByTestId('ids').textContent).toBe('new');
    fireEvent.click(screen.getByRole('button', { name: '다 지우기' }));
    await goto('1');
    await goto('2');
    expect(screen.getByTestId('ids').textContent).toBe('');
  });
});
