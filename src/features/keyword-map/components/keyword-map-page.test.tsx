import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { KeywordMapPage } from './keyword-map-page';

const mocks = vi.hoisted(() => ({
  params: 'pageId=91&versionId=401&runId=7001',
  graph: {
    isPending: false,
    isError: false,
    error: undefined as unknown,
    data: { mode: 'LIST', keywords: [], connections: [] },
  },
  queryEnabled: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(mocks.params),
}));

vi.mock('../hooks/use-keyword-map', () => ({
  useKeywordMapQuery: (enabled: boolean) => {
    mocks.queryEnabled(enabled);
    return mocks.graph;
  },
  useKeywordMapMutations: () => ({
    rename: { isError: false, isPending: false, mutate: vi.fn() },
    remove: { isError: false, isPending: false, mutate: vi.fn() },
    markSeen: { mutate: vi.fn() },
  }),
}));

vi.mock('./keyword-extraction-panel', () => ({
  KeywordExtractionPanel: (props: Record<string, number>) => (
    <div data-testid="keyword-extraction-props">{JSON.stringify(props)}</div>
  ),
}));

describe('FR50 KeywordMapPage extraction import chain', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.params = 'pageId=91&versionId=401&runId=7001';
    mocks.graph.isPending = false;
    mocks.graph.isError = false;
    mocks.graph.error = undefined;
    mocks.graph.data = { mode: 'LIST', keywords: [], connections: [] };
  });

  it('FR50-UI-HTTP-4 page/version/run query를 실제 상태 UI에 숫자로 전달한다', () => {
    render(<KeywordMapPage />);

    expect(screen.getByTestId('keyword-extraction-props')).toHaveTextContent(
      JSON.stringify({ pageId: 91, versionId: 401, initialRunId: 7001 })
    );
  });

  it('FR50-UI-HTTP-5 잘못된 page/version query는 API를 호출하지 않고 복구 경로를 보인다', () => {
    mocks.params = 'pageId=not-a-number&versionId=401';

    render(<KeywordMapPage />);

    expect(mocks.queryEnabled).toHaveBeenCalledWith(false);
    expect(screen.getByRole('alert')).toHaveTextContent(
      '노트 주소를 확인해 주세요'
    );
    expect(
      screen.getByRole('link', { name: '전체 개념 지도 보기' })
    ).toHaveAttribute('href', '/learning/keyword-map');
  });

  it('FR50-UI-HTTP-6 권한 거절은 빈 지도나 일반 오류로 숨기지 않는다', () => {
    mocks.params = '';
    mocks.graph.isError = true;
    mocks.graph.error = {
      isAxiosError: true,
      response: { status: 403 },
    };
    mocks.graph.data = undefined as never;

    render(<KeywordMapPage />);

    expect(
      screen.getByRole('heading', { name: '개념 지도를 볼 권한이 없어요' })
    ).toBeVisible();
  });
});
