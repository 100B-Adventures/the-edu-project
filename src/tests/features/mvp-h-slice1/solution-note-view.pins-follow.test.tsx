import { SolutionNoteView } from '@/features/solution-note/components/solution-note-view';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from './helpers';
import { mocks } from './solution-note-view.mocks';
import {
  pin,
  pinCalls,
  serve,
  stubPaper,
} from './solution-note-view.pins.shared';
import { resetMocks } from './solution-note-view.shared';

vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
  dismissBottomToast: vi.fn(),
}));
vi.mock('@/entities/handwriting', async () =>
  (await import('./solution-note-view.mocks')).factory0()
);
vi.mock('@/shared/api', async () =>
  (await import('./solution-note-view.mocks')).factory1()
);
vi.mock('next/navigation', async () =>
  (await import('./solution-note-view.mocks')).factory2()
);
vi.mock('@/features/open-challenge/hooks/use-open-challenge', async () =>
  (await import('./solution-note-view.mocks')).factory3()
);
vi.mock('@/shared/components/drawing', async (importOriginal) =>
  (await import('./solution-note-view.mocks')).factory4(importOriginal)
);
vi.mock('@/shared/components/drawing/model/drawing-storage', async () =>
  (await import('./solution-note-view.mocks')).factory5()
);

// jsdom 에는 PointerEvent 가 없어 MouseEvent 에 포인터 값을 얹은 대역을 쓴다.
class FakePointerEvent extends MouseEvent {
  pointerId: number;
  pointerType: string;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 0;
    this.pointerType = init.pointerType ?? 'mouse';
  }
}

const client = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });
const view = (queries: QueryClient, linkPinId?: number) => (
  <QueryClientProvider client={queries}>
    <SolutionNoteView
      solutionNoteId={3}
      linkVersionNo={linkPinId === undefined ? undefined : 1}
      linkPinId={linkPinId}
    />
  </QueryClientProvider>
);
const versionsAsked = () =>
  pinCalls().map((call) => Number(String(call[0]).split('/').at(-2)));
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

describe('풀이노트 핀 리뷰 후속', () => {
  beforeEach(() => {
    resetMocks();
    stubPaper();
    vi.stubGlobal('PointerEvent', FakePointerEvent);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('보는 중에 주소만 바뀌어 새 핀을 가리키면 다시 읽고 연다', async () => {
    const queries = client();
    serve(1, { 1: [pin(1, 1, '첫 글')] });
    const { rerender } = render(view(queries));
    await screen.findByTestId('solution-pins');
    serve(1, { 1: [pin(1, 1, '첫 글'), pin(2, 1, '방금 꽂은 글')] });
    rerender(view(queries, 2));
    const card = await screen.findByTestId('solution-pin-card');
    expect(within(card).getByText('방금 꽂은 글')).toBeInTheDocument();
  });

  it('첫 조회가 실패한 뒤 다시 불러오면 주소의 핀을 연다', async () => {
    const user = userEvent.setup();
    serve(1, { 1: 'fail' });
    render(view(client(), 1));
    const retry = await screen.findByRole('button', {
      name: '핀을 불러오지 못했어요 · 다시 불러오기',
    });
    serve(1, { 1: [pin(1, 1, '다시 온 글')] });
    await user.click(retry);
    const card = await screen.findByTestId('solution-pin-card');
    expect(within(card).getByText('다시 온 글')).toBeInTheDocument();
  });

  it('지워진 핀의 주소는 한 번만 다시 읽고 아무것도 열지 않는다', async () => {
    serve(1, { 1: [pin(1, 1, '첫 글')] });
    render(view(client(), 999));
    await waitFor(() => expect(pinCalls()).toHaveLength(2));
    await settle();
    expect(pinCalls()).toHaveLength(2);
    expect(screen.queryByTestId('solution-pin-card')).not.toBeInTheDocument();
  });

  it.each([
    ['가운데', 0.5, 0.4, 148],
    ['아래 끝', 0.5, 0.9, 142],
  ])('%s 핀의 말풍선은 자기 표식을 덮지 않는다', async (_name, x, y, top) => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100);
    serve(1, { 1: [{ ...pin(1, 1, '긴 글'), x, y }] });
    render(view(client(), 1));
    const card = await screen.findByTestId('solution-pin-card');
    await waitFor(() => expect(card.style.top).toBe(`${top}px`));
  });

  /** 지금 풀이를 고칠 수 있게(이전 판 그림을 배경으로) 연다. */
  const serveFixable = (current: number, pins: Parameters<typeof serve>[1]) => {
    serve(current, pins);
    mocks.photoUrl.mockResolvedValue('data:image/png;base64,AAAA');
    const served = mocks.get.getMockImplementation()!;
    mocks.get.mockImplementation(async (url: string) => {
      const data = await served(url);
      return url === '/student/solution-notes/3'
        ? {
            ...data,
            versions: data.versions.map((item: object) => ({
              ...item,
              strokeCount: 0,
            })),
          }
        : data;
    });
  };

  const showOld = async (user: ReturnType<typeof userEvent.setup>) => {
    await screen.findByTestId('pad');
    await user.click(screen.getByTestId('pad-replace'));
    await user.click(
      await screen.findByRole('button', {
        name: '고치기 전 풀이에 남은 핀 1개 보기',
      })
    );
    await screen.findByAltText('고치기 전 풀이');
  };

  it('고치기 전 풀이에서 저장을 누르면 지금 풀이로 돌아오기만 하고, 다시 눌러야 저장한다', async () => {
    const user = userEvent.setup();
    serveFixable(2, { 1: [pin(1, 1, '옛 글')], 2: [] });
    mocks.upload.mockReturnValue(new Promise(() => {}));
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await showOld(user);
    await waitFor(() =>
      expect(screen.getByTestId('note-save-fix')).toBeEnabled()
    );
    await user.click(screen.getByTestId('note-save-fix'));
    expect(screen.queryByAltText('고치기 전 풀이')).not.toBeInTheDocument();
    await settle();
    expect(mocks.upload).not.toHaveBeenCalled();
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledTimes(1));
  });

  it('고치기 전 풀이에서 사진 단추를 누르면 지금 풀이로 돌아온다', async () => {
    const user = userEvent.setup();
    serve(2, { 1: [pin(1, 1, '옛 글')], 2: [] });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await showOld(user);
    await user.click(screen.getByTestId('edit-photo-button'));
    expect(screen.queryByAltText('고치기 전 풀이')).not.toBeInTheDocument();
  });

  it('저장하는 동안에는 표식 위에서 끌어도 획을 넘기지 않는다', async () => {
    const user = userEvent.setup();
    serveFixable(1, { 1: [pin(1, 1, '글')] });
    mocks.upload.mockReturnValue(new Promise(() => {}));
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    const marker = await screen.findByTestId('pin-marker');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('data-drawing-surface', '');
    screen.getByTestId('solution-drawing-surface').append(canvas);
    const downs = vi.fn();
    canvas.addEventListener('pointerdown', downs);
    const drag = () => {
      const at = { pointerId: 7, pointerType: 'mouse', button: 0 };
      fireEvent.pointerDown(marker, { ...at, clientX: 100, clientY: 100 });
      fireEvent.pointerMove(marker, { ...at, clientX: 140, clientY: 100 });
      fireEvent.pointerUp(marker, { ...at, clientX: 140, clientY: 100 });
    };
    drag();
    expect(downs).toHaveBeenCalledTimes(1);
    await user.click(screen.getByTestId('pad-replace'));
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(mocks.upload).toHaveBeenCalled());
    drag();
    expect(downs).toHaveBeenCalledTimes(1);
  });

  it('지금 판을 먼저 읽고 옛 판은 그 뒤에 읽으며, 다시 들어오면 옛 판은 다시 읽지 않는다', async () => {
    const queries = client();
    serve(3, { 1: [], 2: [], 3: [] });
    const served = mocks.get.getMockImplementation()!;
    let release = () => {};
    mocks.get.mockImplementation((url: string) =>
      url.endsWith('/versions/3/pins')
        ? new Promise((resolve) => (release = () => resolve([])))
        : served(url)
    );
    const first = render(view(queries));
    await waitFor(() => expect(pinCalls()).toHaveLength(1));
    await settle();
    expect(versionsAsked()).toEqual([3]);
    release();
    await waitFor(() => expect(versionsAsked().sort()).toEqual([1, 2, 3]));
    first.unmount();
    mocks.get.mockClear();
    render(view(queries));
    await waitFor(() => expect(pinCalls()).toHaveLength(1));
    release();
    await settle();
    expect(versionsAsked()).toEqual([3]);
  });

  const canUndo = () => {
    const undo = vi.fn();
    const redo = vi.fn();
    mocks.padControls = { canUndo: true, canRedo: true, undo, redo };
    return { undo, redo };
  };

  it.each([
    ['edit-tool-undo', 'undo'],
    ['edit-tool-redo', 'redo'],
  ] as const)(
    '고치기 전 풀이에서 %s 는 지금 풀이로 돌아오기만 하고, 다시 눌러야 실행한다',
    async (testId, name) => {
      const user = userEvent.setup();
      const tools = canUndo();
      serveFixable(2, { 1: [pin(1, 1, '옛 글')], 2: [] });
      renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
      await showOld(user);
      await user.click(screen.getByTestId(testId));
      expect(screen.queryByAltText('고치기 전 풀이')).not.toBeInTheDocument();
      expect(tools[name]).not.toHaveBeenCalled();
      await user.click(screen.getByTestId(testId));
      expect(tools[name]).toHaveBeenCalledTimes(1);
    }
  );

  it('고치기 전 풀이에서 지우개를 누르면 지금 풀이로 돌아온다', async () => {
    const user = userEvent.setup();
    serveFixable(2, { 1: [pin(1, 1, '옛 글')], 2: [] });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await showOld(user);
    await user.click(screen.getByTestId('edit-tool-eraser'));
    expect(screen.queryByAltText('고치기 전 풀이')).not.toBeInTheDocument();
  });

  it('고치기 전 풀이에서 되돌리기 자판은 필기판에 닿지 않고 돌아온다', async () => {
    const user = userEvent.setup();
    serveFixable(2, { 1: [pin(1, 1, '옛 글')], 2: [] });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await showOld(user);
    const pad = vi.fn();
    window.addEventListener('keydown', pad);
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
    window.removeEventListener('keydown', pad);
    expect(pad).not.toHaveBeenCalled();
    expect(screen.queryByAltText('고치기 전 풀이')).not.toBeInTheDocument();
  });

  it('좁은 화면의 38vh 스크롤 자리는 시트가 열린 동안에만 있다', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(max-width: 1023px)',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    }));
    serve(1, { 1: [pin(1, 1, '글')] });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    const marker = await screen.findByTestId('pin-marker');
    const room = () => screen.queryByTestId('solution-pin-sheet-room');
    expect(room()).not.toBeInTheDocument();
    await user.click(marker);
    expect(room()).toBeInTheDocument();
    await user.click(
      within(screen.getByTestId('solution-pin-card')).getByRole('button', {
        name: '닫기',
      })
    );
    expect(room()).not.toBeInTheDocument();
  });

  it('핀이 0개면 좁은 화면에도 스크롤 자리가 없다', async () => {
    serve(1, { 1: [] });
    render(view(client(), 1));
    await screen.findByTestId('note-save-fix');
    await settle();
    expect(
      screen.queryByTestId('solution-pin-sheet-room')
    ).not.toBeInTheDocument();
  });
});
