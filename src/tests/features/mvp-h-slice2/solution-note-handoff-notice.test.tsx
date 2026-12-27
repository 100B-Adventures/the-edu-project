import { handwritingRepository } from '@/entities/handwriting/infrastructure/handwriting.repository';
import { useSolutionNoteHandoff } from '@/features/open-challenge/components/solve/use-solution-note-handoff';
import { http } from '@/shared/api/http/http.transport';
import { installHttpInterceptors } from '@/shared/api/http/interceptors';
import { act, renderHook } from '@testing-library/react';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const common = vi.hoisted(() => vi.fn());
const bottom = vi.hoisted(() => vi.fn());
const upload = vi.hoisted(() => vi.fn());
const consentOptions = vi.hoisted(() => vi.fn());

vi.mock('@/shared/lib', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib')>()),
  ShowErrorToast: common,
}));
vi.mock('@/shared/components/ui', () => ({ showBottomToast: bottom }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/features/solution-note/use-handwriting-consent', () => ({
  useHandwritingConsent: (options: unknown) => {
    consentOptions(options);
    return { ensureConsent: async () => true, consentDialog: null };
  },
}));
vi.mock('@/entities/handwriting', () => ({
  handwritingRepository: { uploadHandwriting: upload },
  settleDeferredStrokes: vi.fn(),
}));

const FALLBACK = '풀이노트를 만들지 못했어요. 결과 화면으로 이동해요.';

const failing =
  (status?: number, message?: string) =>
  (config: InternalAxiosRequestConfig) => {
    const response = status
      ? { status, statusText: '', headers: {}, config, data: { message } }
      : undefined;
    return Promise.reject(
      new AxiosError('x', 'ERR', config, {}, response as never)
    );
  };

const handoff = async () => {
  const { result } = renderHook(() => useSolutionNoteHandoff());
  let outcome: unknown;
  await act(async () => {
    outcome = await result.current.handoff({
      challengeId: '7',
      attemptId: '11',
      strokes: [],
      elapsedSeconds: 30,
      shareDrawing: vi.fn(),
    });
  });
  return outcome as { kind: string };
};

const original = http.private.defaults.adapter;
beforeAll(() => {
  installHttpInterceptors();
});
afterAll(() => {
  http.private.defaults.adapter = original;
});

describe('풀이노트 만들기 실패 안내는 하나', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SLICE1', 'on');
    vi.clearAllMocks();
    upload.mockResolvedValue({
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
    });
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ['500', failing(500, 'x'), FALLBACK],
    ['연결 끊김', failing(), FALLBACK],
    [
      '400 이유 있음',
      failing(400, '이미 닫힌 문제예요.'),
      '이미 닫힌 문제예요.',
    ],
  ])('%s', async (_, adapter, text) => {
    http.private.defaults.adapter = adapter;
    const outcome = await handoff();
    expect(outcome.kind).toBe('fallback');
    expect(common).not.toHaveBeenCalled();
    expect(bottom.mock.calls).toEqual([[text]]);
  });

  it('올리기와 동의 요청도 공통 안내를 끈다', async () => {
    http.private.defaults.adapter = failing(500);
    await handoff();
    expect(upload).toHaveBeenCalledWith(expect.anything(), {
      quietErrors: true,
    });
    expect(consentOptions).toHaveBeenCalledWith({ quietErrors: true });
  });
});

describe('조용히 요청한 손글씨 호출', () => {
  it('연결이 끊겨도 공통 안내를 띄우지 않는다', async () => {
    common.mockClear();
    http.private.defaults.adapter = failing();
    await expect(
      handwritingRepository.getConsent('HANDWRITING_STORE', {
        quietErrors: true,
      })
    ).rejects.toBeInstanceOf(AxiosError);
    expect(common).not.toHaveBeenCalled();
  });
});
