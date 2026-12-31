import { SolutionNoteView } from '@/features/solution-note/components/solution-note-view';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from './helpers';
import { mocks } from './solution-note-view.mocks';
import { DETAIL, EXPLANATION, resetMocks } from './solution-note-view.shared';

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

const version = (versionNo: number) => ({
  ...DETAIL.versions[0],
  versionNo,
  pngUrl: `https://img.example/v${versionNo}.png`,
});
const pin = (id: number, versionNo: number, body: string) => ({
  id,
  versionNo,
  x: 0.2 * (id % 4) + 0.1,
  y: 0.4,
  body,
  status: 'OPEN',
  authorKind: 'TEACHER',
  createdAt: '2026-12-30T10:00:00',
  author: { memberId: 7, name: '김선생', profileImageUrl: null },
});

/** 풀이 상세와 판별 핀을 돌려주는 가짜 서버. 핀 값이 'fail' 이면 그 조회는 실패한다. */
const serve = (current: number, pins: Record<number, unknown[] | 'fail'>) => {
  const detail = {
    ...DETAIL,
    currentVersionNo: current,
    versions: Array.from({ length: current }, (_, i) => version(i + 1)),
  };
  mocks.get.mockImplementation((url: string) => {
    if (url === '/student/solution-notes/3') return Promise.resolve(detail);
    if (url === '/student/solution-notes/3/explanation')
      return Promise.resolve(EXPLANATION);
    const match = url.match(/versions\/(\d+)\/pins$/);
    if (match) {
      const rows = pins[Number(match[1])] ?? [];
      return rows === 'fail'
        ? Promise.reject(new Error('500'))
        : Promise.resolve(rows);
    }
    return Promise.reject(new Error(`unmocked ${url}`));
  });
};
const pinCalls = () =>
  mocks.get.mock.calls.filter((call) => String(call[0]).endsWith('/pins'));

class LoadedImage {
  naturalWidth = 400;
  naturalHeight = 300;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_value: string) {
    queueMicrotask(() => this.onload?.());
  }
}

describe('풀이노트 핀 보기 (day.solnote v3.1.11)', () => {
  beforeEach(() => {
    resetMocks();
    vi.stubGlobal('Image', LoadedImage);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 400,
      bottom: 300,
      width: 400,
      height: 300,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('K0 핀이 없으면 핀 줄·표식·목록을 만들지 않는다', async () => {
    serve(1, { 1: [] });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await waitFor(() => expect(pinCalls()).toHaveLength(1));
    await screen.findByTestId('note-save-fix');
    expect(screen.queryByTestId('solution-pin-row')).not.toBeInTheDocument();
    expect(screen.queryByTestId('solution-pins')).not.toBeInTheDocument();
    expect(screen.queryByTestId('solution-pin-list')).not.toBeInTheDocument();
  });

  it('K1·K2·K8 표식을 누르면 글과 글쓴이가 펼쳐지고, 끄면 표식이 사라지고 개수는 남는다', async () => {
    const user = userEvent.setup();
    serve(1, { 1: [pin(1, 1, '부호를 다시 봐요'), pin(2, 1, '한 줄 더')] });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    const marker = await screen.findByRole('button', {
      name: '핀 1 · 아직 안 고침',
    });
    expect(screen.queryByText('부호를 다시 봐요')).not.toBeInTheDocument();
    await user.click(marker);
    const card = screen.getByTestId('solution-pin-card');
    expect(within(card).getByText('부호를 다시 봐요')).toBeInTheDocument();
    expect(within(card).getByText('김선생')).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: '닫기' }));
    expect(screen.queryByTestId('solution-pin-card')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '핀 표시 끄기' }));
    expect(screen.queryByTestId('solution-pins')).not.toBeInTheDocument();
    expect(screen.getByTestId('solution-pin-count')).toHaveTextContent(
      '선생님 핀 2'
    );
  });

  it('K3 주소의 핀은 열린 채로 보인다', async () => {
    serve(1, { 1: [pin(1, 1, '첫 글'), pin(2, 1, '둘째 글')] });
    renderWithQuery(
      <SolutionNoteView
        solutionNoteId={3}
        linkVersionNo={1}
        linkPinId={2}
      />
    );
    const card = await screen.findByTestId('solution-pin-card');
    expect(within(card).getByText('둘째 글')).toBeInTheDocument();
  });

  it('K3 지워지거나 숨겨진 핀의 주소는 아무것도 열지 않고 풀이를 보인다', async () => {
    serve(1, { 1: [pin(1, 1, '첫 글')] });
    renderWithQuery(
      <SolutionNoteView
        solutionNoteId={3}
        linkVersionNo={1}
        linkPinId={999}
      />
    );
    await screen.findByTestId('solution-pins');
    expect(screen.queryByTestId('solution-pin-card')).not.toBeInTheDocument();
  });

  it('K9·K10 고치기 전 풀이에만 남은 핀은 단추만 보이고, 누르면 그 풀이와 핀을 본다', async () => {
    const user = userEvent.setup();
    serve(2, { 1: [pin(1, 1, '옛 글')], 2: [] });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    const show = await screen.findByRole('button', {
      name: '고치기 전 풀이에 남은 핀 1개 보기',
    });
    expect(screen.queryByTestId('solution-pins')).not.toBeInTheDocument();
    await user.click(show);
    expect(await screen.findByTestId('solution-pins')).toBeInTheDocument();
    expect(screen.getByAltText('고치기 전 풀이')).toHaveAttribute(
      'src',
      'https://img.example/v1.png'
    );
    await user.click(
      screen.getAllByRole('button', { name: '지금 풀이 보기' })[0]!
    );
    expect(screen.queryByAltText('고치기 전 풀이')).not.toBeInTheDocument();
  });

  it('K10 주소의 판이 지금 풀이보다 옛것이면 그 풀이에서 핀을 연다', async () => {
    serve(2, { 1: [pin(1, 1, '옛 글')], 2: [] });
    renderWithQuery(
      <SolutionNoteView
        solutionNoteId={3}
        linkVersionNo={1}
        linkPinId={1}
      />
    );
    const card = await screen.findByTestId('solution-pin-card');
    expect(within(card).getByText('옛 글')).toBeInTheDocument();
    expect(screen.getByAltText('고치기 전 풀이')).toBeInTheDocument();
  });

  it('K11 핀 조회가 실패해도 고치기 저장은 그대로 있고, 다시 불러올 수 있다', async () => {
    const user = userEvent.setup();
    serve(1, { 1: 'fail' });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    const retry = await screen.findByRole('button', {
      name: '핀을 불러오지 못했어요 · 다시 불러오기',
    });
    expect(screen.getByTestId('note-save-fix')).toBeInTheDocument();
    const before = pinCalls().length;
    await user.click(retry);
    await waitFor(() => expect(pinCalls().length).toBeGreaterThan(before));
  });

  it('K12 판 기록이 빈 옛 풀이도 지금 판의 핀을 목록으로 보인다', async () => {
    serve(1, { 1: [pin(1, 1, '옛 풀이의 글')] });
    const served = mocks.get.getMockImplementation()!;
    mocks.get.mockImplementation((url: string) =>
      url === '/student/solution-notes/3'
        ? Promise.resolve({ ...DETAIL, versions: [] })
        : served(url)
    );
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    const list = await screen.findByTestId('solution-pin-list');
    expect(within(list).getByText('옛 풀이의 글')).toBeInTheDocument();
  });

  it('K4 핀이 넷 이상이면 풀이 아래 목록을 두고, K12 그림이 없으면 글을 전부 보인다', async () => {
    serve(1, { 1: [1, 2, 3, 4, 5, 6].map((id) => pin(id, 1, `글 ${id}`)) });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    const list = await screen.findByTestId('solution-pin-list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    expect(
      within(list).getByRole('button', { name: '핀 6개 모두 보기' })
    ).toBeInTheDocument();
  });
});
