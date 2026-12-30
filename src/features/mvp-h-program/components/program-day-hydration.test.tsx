import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { shellKeys } from '@/entities/shell';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProgramDayWorkspace } from './program-day-workspace';

const mocks = vi.hoisted(() => ({
  programDay: vi.fn(),
  programDays: vi.fn(),
  submitProgramDay: vi.fn(),
  getLearningTarget: vi.fn(),
  getLearningContext: vi.fn(),
}));

vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: { id: 7 } }),
}));
vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: mocks,
}));
vi.mock('@/features/mvp-h-program/api/program-day-learning.repository', () => ({
  programDayLearningRepository: {
    getLearningContext: mocks.getLearningContext,
    getLearningTarget: mocks.getLearningTarget,
  },
}));
vi.mock('@/shared/components/drawing/model/drawing-storage', () => ({
  loadPageStrokes: vi.fn().mockResolvedValue([]),
  savePageStrokes: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  DrawingCanvas: () => null,
}));

const makeClient = (filled: boolean) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  if (filled)
    client.setQueryData(shellKeys.track(), {
      track: 'PAID',
      primaryStudyRoomId: 760,
    });
  return client;
};

const tree = (client: QueryClient) => (
  <QueryClientProvider client={client}>
    <ProgramDayWorkspace dayNo={12} />
  </QueryClientProvider>
);

describe('S23-17 p58.day 서버 그림과 첫 그림이 같다(React #418, 회장 12-20 QA)', () => {
  beforeEach(() => {
    window.localStorage.setItem('odk.p58.vw', '52');
    mocks.programDay.mockResolvedValue(null);
    mocks.programDays.mockResolvedValue([]);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      }
    );
  });
  afterEach(() => {
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it.each([
    ['조회 캐시가 비어 있을 때', false],
    ['하이드레이션 도중 트랙 조회가 먼저 차 있을 때', true],
  ])('%s 하이드레이션 오류가 없다', async (_name, filled) => {
    // 서버: 캐시가 비어 있고 기기 저장값도 없다. 브라우저: 캐시·기기 저장값이 이미 있을 수 있다.
    const serverHtml = renderToString(tree(makeClient(false)));
    const container = document.createElement('div');
    container.innerHTML = serverHtml;
    document.body.appendChild(container);

    const recoverable: unknown[] = [];
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await act(async () => {
      hydrateRoot(container, tree(makeClient(filled)), {
        onRecoverableError: (error) => recoverable.push(error),
      });
    });

    const hydrationErrors = errors.mock.calls.filter((call) =>
      String(call[0]).match(/hydrat|did not match|#418/i)
    );
    errors.mockRestore();
    container.remove();
    expect(recoverable).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  it('대조 시험: 서버와 다른 글자를 그리면 이 시험 방식이 오류를 잡는다', async () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(<p>서버</p>);
    document.body.appendChild(container);
    const recoverable: unknown[] = [];
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await act(async () => {
      hydrateRoot(container, <p>브라우저</p>, {
        onRecoverableError: (error) => recoverable.push(error),
      });
    });
    errors.mockRestore();
    container.remove();
    expect(recoverable.length).toBeGreaterThan(0);
  });
});
