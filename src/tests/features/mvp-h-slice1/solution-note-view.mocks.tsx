import { useEffect } from 'react';

import { vi } from 'vitest';

const hoisted = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  push: vi.fn(),
  getConsent: vi.fn(),
  grant: vi.fn(),
  upload: vi.fn(),
  settle: vi.fn(),
  fetchPayload: vi.fn(),
  photoUrl: vi.fn(),
  loadDraft: vi.fn().mockResolvedValue([]),
  savePage: vi.fn(),
  /** 도구 상태 덮어쓰기(되돌리기 가능 등) */
  padControls: {} as Record<string, unknown>,
  padForce: null as Array<Record<string, unknown>> | null,
  padBase: [] as Array<Record<string, unknown>>,
}));
export const mocks = hoisted;
export const factory0 = () => ({
  handwritingRepository: {
    getConsent: mocks.getConsent,
    grantConsent: mocks.grant,
    uploadHandwriting: mocks.upload,
    fetchStrokes: vi.fn(),
    fetchStrokesPayload: mocks.fetchPayload,
    photoToDataUrl: mocks.photoUrl,
  },
  settleDeferredStrokes: mocks.settle,
  flushStrokesOutbox: vi.fn(),
});

export const factory1 = () => ({
  api: { private: { get: mocks.get, put: mocks.put, post: mocks.post } },
});

export const factory2 = () => ({
  useRouter: () => ({ push: mocks.push, back: vi.fn() }),
});

export const factory3 = () => ({
  useOpenChallengeDetailQuery: () => ({ data: undefined }),
  useMyOpenChallengeDetailQuery: () => ({ data: undefined }),
});

export const factory4 = async (importOriginal: <T>() => Promise<T>) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  usePadControls: () => ({
    tool: 'pen',
    color: '#111111',
    size: 2,
    canUndo: false,
    canRedo: false,
    hasStrokes: false,
    setTool: () => undefined,
    setColor: () => undefined,
    setSize: () => undefined,
    undo: () => undefined,
    redo: () => undefined,
    clear: () => undefined,
    register: () => undefined,
    setFlags: () => undefined,
    ...mocks.padControls,
  }),
  PenOptionsPopover: () => null,
  SolutionDrawingPad: ({
    onStrokesChange,
    initialStrokes,
    inactive,
  }: {
    inactive?: boolean;
    onStrokesChange: (strokes: Array<Record<string, unknown>>) => void;
    initialStrokes?: Array<Record<string, unknown>>;
  }) => {
    // 실제 패드처럼 마운트할 때 이전 판 획을 되살려 알려 준다.
    useEffect(() => {
      onStrokesChange(mocks.padForce ?? initialStrokes ?? mocks.padBase);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return (
      <div
        data-testid="pad"
        data-inactive={String(Boolean(inactive))}
      >
        {/* 실제 패드처럼 그림 자리를 가진다(핀 표식이 이 자리를 잰다). */}
        <div data-testid="solution-drawing-surface" />
        <button
          type="button"
          data-testid="pad-replace"
          onClick={() =>
            onStrokesChange([
              {
                id: 'new-1',
                pageNumber: 1,
                points: [
                  { x: 0.3, y: 0.3 },
                  { x: 0.4, y: 0.4 },
                ],
                color: '#111111',
                size: 2,
                tool: 'pen',
              },
            ])
          }
        >
          한 획 바꾸기
        </button>
        <button
          type="button"
          data-testid="pad-write"
          onClick={() =>
            onStrokesChange([
              {
                id: 'draft-1',
                pageNumber: 1,
                points: [
                  { x: 0.1, y: 0.2 },
                  { x: 0.2, y: 0.3 },
                ],
                color: '#111111',
                size: 2,
                tool: 'pen',
              },
            ])
          }
        >
          필기 쓰기
        </button>
      </div>
    );
  },
});

export const factory5 = () => ({
  savePageStrokes: mocks.savePage,
  loadPageStrokes: mocks.loadDraft,
});
