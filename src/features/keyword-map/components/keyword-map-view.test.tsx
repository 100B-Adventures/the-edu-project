import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { KeywordMapView } from './keyword-map-view';

const keyword = (id: number, name: string) => ({
  id,
  name,
  occurrenceCount: 3,
  noteCount: 2,
  newKeyword: id === 1,
  notes: [
    {
      pageId: 90 + id,
      nodeId: 30 + id,
      pagePosition: id,
      noteTitle: '함수의 극한',
    },
  ],
});

describe('FR-50 키워드 맵 화면 계약', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('T-FR50-UI-1 10개 미만이면 빈약한 그림 대신 정확한 안내와 편집 가능한 목록을 보인다', () => {
    render(
      <KeywordMapView
        map={{
          mode: 'LIST',
          keywords: [keyword(1, '미분'), keyword(2, '접선')],
          connections: [{ sourceId: 1, targetId: 2, weight: 1 }],
        }}
        onRename={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(
      screen.getByText('개념이 10개 넘게 쌓이면 서로 이어진 그림이 보여요')
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('미분')).toBeInTheDocument();
    expect(screen.getByLabelText('미분 이름 고치기')).toBeInTheDocument();
  });

  it('T-FR50-UI-2 shell ON이면 해당 노트의 nodeId와 pageId를 write 경로에 보존한다', async () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    const user = userEvent.setup();
    const keywords = Array.from({ length: 10 }, (_, index) =>
      keyword(index + 1, `개념 ${index + 1}`)
    );
    render(
      <KeywordMapView
        map={{
          mode: 'GRAPH',
          keywords,
          connections: [{ sourceId: 1, targetId: 2, weight: 2 }],
        }}
        onRename={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: '개념 1, 노트 2쪽' }));

    expect(screen.getByRole('link', { name: /함수의 극한/ })).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes/31/write?pageId=91'
    );
    expect(
      screen.getByRole('button', { name: '키워드 목록 보기' })
    ).toBeInTheDocument();
  });

  it('T-FR50-UI-5 shell OFF이면 살아 있는 legacy 노트 경로와 pageId query를 보존한다', async () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'off');
    const user = userEvent.setup();
    const keywords = Array.from({ length: 10 }, (_, index) =>
      keyword(index + 1, `개념 ${index + 1}`)
    );
    render(
      <KeywordMapView
        map={{ mode: 'GRAPH', keywords, connections: [] }}
        onRename={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: '개념 1, 노트 2쪽' }));

    const href = screen
      .getByRole('link', { name: /함수의 극한/ })
      .getAttribute('href');
    expect(href).toBe('/dashboard/student/unit-notes/31?pageId=91');
    const url = new URL(href!, 'https://odokgong.local');
    expect(url.pathname).toBe('/dashboard/student/unit-notes/31');
    expect(url.searchParams.get('pageId')).toBe('91');
  });

  it('T-FR50-UI-3 목록 대체 버튼은 그래프와 같은 자리에서 키워드 목록으로 전환한다', async () => {
    const user = userEvent.setup();
    const keywords = Array.from({ length: 10 }, (_, index) =>
      keyword(index + 1, `개념 ${index + 1}`)
    );
    render(
      <KeywordMapView
        map={{ mode: 'GRAPH', keywords, connections: [] }}
        onRename={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: '키워드 목록 보기' }));

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '키워드 그림 보기' })
    ).toBeInTheDocument();
  });

  it('T-FR50-UI-4 키워드 삭제는 확인을 한 번 더 받아 오조작을 막는다', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(
      <KeywordMapView
        map={{ mode: 'LIST', keywords: [keyword(1, '미분')], connections: [] }}
        onRename={vi.fn()}
        onDelete={onDelete}
      />
    );

    await user.click(screen.getByLabelText('미분 키워드 지우기'));
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: '정말 지우기' }));
    expect(onDelete).toHaveBeenCalledWith(1);
  });
});

// jsdom 에는 PointerEvent 가 없어 좌표가 빠진다. MouseEvent 에 pointerId 를 붙여 보낸다.
const pointer = (
  target: Element,
  type: string,
  { x, y, id = 1 }: { x: number; y: number; id?: number }
) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
  });
  Object.defineProperty(event, 'pointerId', { value: id });
  fireEvent(target, event);
};

const renderGraph = () => {
  render(
    <KeywordMapView
      map={{
        mode: 'GRAPH',
        keywords: Array.from({ length: 11 }, (_, index) =>
          keyword(index + 1, `개념 ${index + 1}`)
        ),
        connections: [],
      }}
      onRename={vi.fn()}
      onDelete={vi.fn()}
    />
  );
  const svg = screen.getByRole('img');
  const capture = vi.fn();
  Object.defineProperty(svg, 'setPointerCapture', { value: capture });
  return {
    svg,
    capture,
    dot: screen.getByRole('button', { name: '개념 1, 노트 2쪽' }),
    canvas: svg.querySelector('g')!,
  };
};

describe('FR-50 AC-50b 그림의 점 누르기와 끌기', () => {
  it('T-FR50-UI-6 마우스로 누르고 떼는 동안 포인터를 잡지 않아 click 이 점에 남는다', () => {
    const { capture, dot } = renderGraph();

    pointer(dot, 'pointerdown', { x: 100, y: 100 });
    pointer(dot, 'pointermove', { x: 102, y: 101 });
    pointer(dot, 'pointerup', { x: 102, y: 101 });
    fireEvent.click(dot);

    expect(capture).not.toHaveBeenCalled();
    expect(
      screen.getByRole('link', { name: /함수의 극한/ })
    ).toBeInTheDocument();
  });

  it('T-FR50-UI-7 끌면 그때 포인터를 잡고 지도가 움직이며, 놓을 때 점은 선택되지 않는다', () => {
    const { capture, dot, canvas } = renderGraph();
    const before = canvas.getAttribute('transform');

    pointer(dot, 'pointerdown', { x: 100, y: 100 });
    pointer(dot, 'pointermove', { x: 140, y: 100 });
    pointer(dot, 'pointerup', { x: 140, y: 100 });
    fireEvent.click(dot);

    expect(capture).toHaveBeenCalledWith(1);
    expect(canvas.getAttribute('transform')).not.toBe(before);
    expect(
      screen.queryByRole('link', { name: /함수의 극한/ })
    ).not.toBeInTheDocument();

    // 끌기 다음의 누름은 다시 고른다.
    pointer(dot, 'pointerdown', { x: 100, y: 100 });
    pointer(dot, 'pointerup', { x: 100, y: 100 });
    fireEvent.click(dot);
    expect(
      screen.getByRole('link', { name: /함수의 극한/ })
    ).toBeInTheDocument();
  });

  it('T-FR50-UI-8 두 손가락 벌리기는 확대하고 점을 선택하지 않는다', () => {
    const { svg, dot, canvas } = renderGraph();

    pointer(dot, 'pointerdown', { x: 100, y: 100, id: 1 });
    pointer(svg, 'pointerdown', { x: 200, y: 100, id: 2 });
    pointer(svg, 'pointermove', { x: 210, y: 100, id: 2 });
    pointer(svg, 'pointermove', { x: 300, y: 100, id: 2 });
    pointer(svg, 'pointerup', { x: 300, y: 100, id: 2 });
    pointer(dot, 'pointerup', { x: 100, y: 100, id: 1 });
    fireEvent.click(dot);

    expect(canvas.getAttribute('transform')).toContain('scale(1.5)');
    expect(
      screen.queryByRole('link', { name: /함수의 극한/ })
    ).not.toBeInTheDocument();
  });

  it('T-FR50-UI-9 누른 채 그림 밖으로 나간 포인터는 버려 다음 누름이 확대로 오인되지 않는다', () => {
    const { svg, canvas } = renderGraph();

    pointer(svg, 'pointerdown', { x: 100, y: 100, id: 1 });
    pointer(svg, 'pointerout', { x: 0, y: 0, id: 1 });
    pointer(svg, 'pointerdown', { x: 100, y: 100, id: 3 });
    pointer(svg, 'pointermove', { x: 140, y: 100, id: 3 });
    pointer(svg, 'pointermove', { x: 180, y: 100, id: 3 });

    expect(canvas.getAttribute('transform')).toContain('scale(1)');
    expect(canvas.getAttribute('transform')).toContain('translate(20 0)');
  });
});

describe('FR-50 그림의 휠 확대와 남는 포인터', () => {
  it('T-FR50-UI-11 휠 확대는 페이지 스크롤을 막고, 그림을 다시 열어도 그대로다', async () => {
    const user = userEvent.setup();
    const { svg, canvas } = renderGraph();

    expect(fireEvent.wheel(svg, { deltaY: -100 })).toBe(false);
    expect(canvas.getAttribute('transform')).toContain('scale(1.12)');

    await user.click(screen.getByRole('button', { name: '키워드 목록 보기' }));
    await user.click(screen.getByRole('button', { name: '키워드 그림 보기' }));
    expect(fireEvent.wheel(screen.getByRole('img'), { deltaY: -100 })).toBe(
      false
    );
  });

  it('T-FR50-UI-12 누른 채 목록으로 바꿔도 다음 끌기가 두 손가락 확대로 오인되지 않는다', async () => {
    const user = userEvent.setup();
    const { svg } = renderGraph();
    pointer(svg, 'pointerdown', { x: 100, y: 100, id: 1 });
    await user.click(screen.getByRole('button', { name: '키워드 목록 보기' }));
    await user.click(screen.getByRole('button', { name: '키워드 그림 보기' }));

    const next = screen.getByRole('img');
    pointer(next, 'pointerdown', { x: 100, y: 100, id: 3 });
    pointer(next, 'pointermove', { x: 140, y: 100, id: 3 });
    pointer(next, 'pointermove', { x: 180, y: 100, id: 3 });

    const transform = next.querySelector('g')!.getAttribute('transform');
    expect(transform).toContain('scale(1)');
    expect(transform).toContain('translate(20 0)');
  });

  it('T-FR50-UI-13 마우스 오른쪽 단추로 누른 뒤 움직여도 지도는 따라오지 않는다', () => {
    const { svg, canvas } = renderGraph();
    const before = canvas.getAttribute('transform');
    const down = new MouseEvent('pointerdown', {
      bubbles: true,
      button: 2,
      clientX: 100,
      clientY: 100,
    });
    Object.defineProperties(down, {
      pointerId: { value: 1 },
      pointerType: { value: 'mouse' },
    });
    fireEvent(svg, down);
    pointer(svg, 'pointermove', { x: 180, y: 100 });

    expect(canvas.getAttribute('transform')).toBe(before);
  });
});

describe('FR-50 AC-50b·50e·50h 키워드 목록에서 노트로', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ['LIST', 2],
    ['GRAPH', 11],
  ] as const)(
    'T-FR50-UI-10 %s 목록에서 키워드를 누르면 입력 칸이 아니라 그 키워드의 노트 목록이 뜬다',
    async (mode, count) => {
      vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
      const user = userEvent.setup();
      render(
        <KeywordMapView
          map={{
            mode,
            keywords: Array.from({ length: count }, (_, index) =>
              keyword(index + 1, `개념 ${index + 1}`)
            ),
            connections: [],
          }}
          onRename={vi.fn()}
          onDelete={vi.fn()}
        />
      );
      if (mode === 'GRAPH')
        await user.click(
          screen.getByRole('button', { name: '키워드 목록 보기' })
        );

      const name = screen.getByRole('button', { name: /^개념 2 ?3번/ });
      await user.click(name);

      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      expect(name).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('link', { name: /함수의 극한/ })).toHaveAttribute(
        'href',
        '/dashboard/student/unit-notes/32/write?pageId=92'
      );

      await user.click(screen.getByLabelText('개념 2 이름 고치기'));
      expect(screen.getByLabelText('개념 2 키워드 이름')).toBeInTheDocument();
    }
  );
});

describe('확인 대기 개념만 있는 지도 자리', () => {
  const EMPTY = { mode: 'LIST' as const, keywords: [], connections: [] };

  it('T-KM-PENDING-1 확인 대기 제안이 있으면 확인하면 들어간다는 한 줄만 보이고 첫 노트 단추가 없다', () => {
    render(
      <KeywordMapView
        map={EMPTY}
        hasPendingSuggestions
        onRename={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(
      screen.getByText('개념 후보를 확인해 저장하면 지도에 들어가요')
    ).toBeVisible();
    expect(screen.queryByRole('link', { name: '첫 노트 쓰기' })).toBeNull();
    expect(screen.queryByText(/첫 개념노트를 쓰면/)).toBeNull();
  });

  it('T-KM-PENDING-2 제안이 없으면 첫 노트 안내 그대로다', () => {
    render(
      <KeywordMapView
        map={EMPTY}
        onRename={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(
      screen.getByRole('link', { name: '첫 노트 쓰기' })
    ).toBeInTheDocument();
  });
});
