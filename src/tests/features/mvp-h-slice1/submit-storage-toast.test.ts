import { submitSolutionNote } from '@/features/solution-note/submit-solution-note';
import { http } from '@/shared/api/http/http.transport';
import { installHttpInterceptors } from '@/shared/api/http/interceptors';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const toast = vi.hoisted(() => vi.fn());

vi.mock('@/shared/lib', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib')>()),
  ShowErrorToast: toast,
}));
vi.mock('@/entities/handwriting', () => ({
  handwritingRepository: {
    uploadHandwriting: vi.fn().mockResolvedValue({
      pngMediaId: 1,
      strokesMediaId: null,
      strokesDeferred: false,
      strokeCount: 0,
      strokeBytes: 0,
      strokesSha256: null,
      pngSha256: 'b'.repeat(64),
      schemaVersion: 1,
      layoutWidth: 1024,
      layoutHeight: 1400,
    }),
  },
  settleDeferredStrokes: vi.fn(),
}));

const unavailable = (config: InternalAxiosRequestConfig) =>
  Promise.reject(
    new AxiosError(
      'x',
      'ERR_BAD_RESPONSE',
      config,
      {},
      {
        status: 503,
        statusText: '',
        headers: {},
        config,
        data: { code: 'HANDWRITING_STORAGE_UNAVAILABLE' },
      }
    )
  );

const submit = () =>
  submitSolutionNote(
    { attemptId: 1, strokes: [], elapsedSeconds: 3, idempotencyKey: 'k' },
    async () => true
  ).catch((error: unknown) => error);

describe('풀이노트 저장소 503 의 서버 오류 알림', () => {
  const original = http.private.defaults.adapter;
  let uninstall: unknown;
  beforeAll(() => {
    uninstall = installHttpInterceptors();
  });
  afterAll(() => {
    http.private.defaults.adapter = original;
    if (typeof uninstall === 'function') uninstall();
  });

  it('첫 실패 뒤 다시 보낸 것이 성공하면 알림이 뜨지 않는다', async () => {
    toast.mockClear();
    let calls = 0;
    http.private.defaults.adapter = async (config) => {
      calls += 1;
      if (calls === 1) return unavailable(config);
      return {
        status: 201,
        statusText: '',
        headers: {},
        config,
        data: {
          status: 201,
          message: 'ok',
          data: { solutionNoteId: 5 },
        },
      };
    };
    await submit();
    expect(calls).toBe(2);
    expect(toast).not.toHaveBeenCalled();
  });

  it('두 번째도 실패하면 알림이 한 번 나온다', async () => {
    toast.mockClear();
    let calls = 0;
    http.private.defaults.adapter = async (config) => {
      calls += 1;
      return unavailable(config);
    };
    await submit();
    expect(calls).toBe(2);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith(
      'SERVER_ERROR',
      '잠시 문제가 생겼어요. 조금 뒤에 다시 해 주세요.'
    );
  });
});
