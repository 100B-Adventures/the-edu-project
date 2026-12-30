import { render, screen } from '@testing-library/react';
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
