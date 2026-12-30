import { sha256Hex } from '@/entities/handwriting/infrastructure/handwriting.repository';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  DayAlreadySubmittedError,
  useDayNoteSubmit,
} from './use-day-note-submit';

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  submit: vi.fn(),
  programDay: vi.fn(),
  ensureConsent: vi.fn(),
  consentOptions: vi.fn(),
}));

vi.mock('@/entities/handwriting', () => ({
  handwritingRepository: { uploadHandwriting: mocks.upload },
}));
vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: {
    submitProgramDay: mocks.submit,
    programDay: mocks.programDay,
  },
}));
vi.mock('@/features/solution-note/use-handwriting-consent', () => ({
  useHandwritingConsent: (options: unknown) => {
    mocks.consentOptions(options);
    return { ensureConsent: mocks.ensureConsent, consentDialog: null };
  },
}));

const input = {
  dayNo: 3,
  noteBody: '손필기 개념노트 · 3일차',
  referenceAnchors: ['3일차'],
  strokes: [{}] as never,
  photos: [] as File[],
};
const REF = { pngMediaId: 1, strokesDeferred: false };
const setup = () => renderHook(() => useDayNoteSubmit()).result;
// act 안에서 실패가 새어 나가면 다음 시험의 렌더가 깨진다. 잡아 두었다가 밖에서 던진다.
const run = async (result: ReturnType<typeof setup>, next = input) => {
  let failure: unknown;
  await act(() =>
    result.current.submit(next).catch((error: unknown) => {
      failure = error;
    })
  );
  if (failure) throw failure;
};

describe('useDayNoteSubmit (F-30)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.ensureConsent.mockResolvedValue(true);
    mocks.upload.mockResolvedValue(REF);
    mocks.submit.mockResolvedValue({});
    mocks.programDay.mockResolvedValue({ submitted: false });
  });

  test('올린 뒤 그 필기를 붙여 제출한다', async () => {
    await run(setup());
    expect(mocks.upload).toHaveBeenCalledWith(
      { strokes: input.strokes, appendPhotos: [], pngOnly: false },
      { quietErrors: true }
    );
    expect(mocks.submit).toHaveBeenCalledWith(
      3,
      input.noteBody,
      input.referenceAnchors,
      REF
    );
  });

  test('동의 창은 거절해도 그림이 저장된다고 알린다', () => {
    setup();
    expect(mocks.consentOptions).toHaveBeenCalledWith({
      description:
        '쓴 순서(획)까지 함께 저장할까요? 동의하지 않아도 그림은 저장돼요.',
      quietErrors: true,
    });
  });

  test('저장을 거절하면 획 없이 PNG 만 올린다', async () => {
    mocks.ensureConsent.mockResolvedValue(false);
    await run(setup());
    expect(mocks.upload.mock.calls[0]![0].pngOnly).toBe(true);
  });

  test.each([
    ['올리기 실패', () => mocks.upload.mockRejectedValue(new Error('put'))],
    [
      '획 파일만 실패',
      () => mocks.upload.mockResolvedValue({ strokesDeferred: true }),
    ],
  ])('%s: 제출하지 않는다', async (_, arrange) => {
    arrange();
    await expect(run(setup())).rejects.toThrow();
    expect(mocks.submit).not.toHaveBeenCalled();
  });

  test('제출만 실패한 뒤 다시 누르면 올려 둔 것을 다시 쓴다', async () => {
    mocks.submit.mockRejectedValueOnce(new Error('500'));
    const result = setup();
    await expect(run(result)).rejects.toThrow('500');
    await run(result);
    expect(mocks.upload).toHaveBeenCalledTimes(1);
    expect(mocks.submit).toHaveBeenCalledTimes(2);
  });

  test('실패 뒤 더 쓰면 새로 올린다', async () => {
    mocks.submit.mockRejectedValueOnce(new Error('500'));
    const result = setup();
    await expect(run(result)).rejects.toThrow();
    await run(result, { ...input, strokes: [{}, {}] as never });
    expect(mocks.upload).toHaveBeenCalledTimes(2);
  });

  // jsdom 의 Blob 에는 arrayBuffer 가 없어 읽기만 흉내 낸다.
  const blobOf = (text: string) =>
    ({
      arrayBuffer: async () => new TextEncoder().encode(text).buffer,
    }) as Blob;
  const serverHas = async (text: string) => {
    const { sha256Hex } = await vi.importActual<
      typeof import('@/entities/handwriting/infrastructure/handwriting.repository')
    >('@/entities/handwriting/infrastructure/handwriting.repository');
    mocks.upload.mockResolvedValue({
      ...REF,
      pngSha256: await sha256Hex(blobOf('mine')),
    });
    mocks.submit.mockRejectedValue(new Error('network'));
    mocks.programDay.mockResolvedValue({
      submitted: true,
      handwritingImageUrl: 'https://files.test/a.png',
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, blob: async () => blobOf(text) })
    );
  };

  test('서버가 이미 받았는데 응답만 잃었으면(올린 그림과 같으면) 성공이다', async () => {
    await serverHas('mine');
    await expect(run(setup())).resolves.toBeUndefined();
  });

  test('다른 기기가 먼저 낸 날이면 성공으로 보지 않는다', async () => {
    await serverHas('other device');
    await expect(run(setup())).rejects.toBeInstanceOf(DayAlreadySubmittedError);
  });

  test('응답을 잃은 뒤 더 쓰고 올리기가 실패하면, 옛 그림이 남아 있어도 성공이 아니다', async () => {
    await serverHas('mine');
    mocks.programDay.mockResolvedValueOnce({ submitted: false });
    const result = setup();
    await expect(run(result)).rejects.toThrow('network');
    mocks.upload.mockRejectedValueOnce(new Error('put'));
    await expect(
      run(result, { ...input, strokes: [{}, {}] as never })
    ).rejects.toBeInstanceOf(DayAlreadySubmittedError);
  });

  test('비교용 그림 읽기에는 시간 제한이 있다', async () => {
    await serverHas('mine');
    await run(setup());
    expect(fetch).toHaveBeenCalledWith('https://files.test/a.png', {
      signal: expect.any(AbortSignal),
    });
  });

  test('제출 그림이 없거나 못 읽으면 성공으로 보지 않는다', async () => {
    mocks.submit.mockRejectedValue(new Error('409'));
    mocks.programDay.mockResolvedValue({ submitted: true });
    await expect(run(setup())).rejects.toBeInstanceOf(DayAlreadySubmittedError);
  });

  test('서버가 동의를 다시 요구하면 다시 묻고, 거절하면 획 없이 올려 한 번 더 보낸다', async () => {
    mocks.ensureConsent
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    mocks.submit.mockRejectedValueOnce(
      Object.assign(new Error('400'), {
        isAxiosError: true,
        response: { data: { code: 'CONSENT_REQUIRED' } },
      })
    );
    await run(setup());
    expect(mocks.ensureConsent).toHaveBeenLastCalledWith(true);
    expect(mocks.upload.mock.calls.map(([arg]) => arg.pngOnly)).toEqual([
      false,
      true,
    ]);
    expect(mocks.submit).toHaveBeenCalledTimes(2);
  });

  test('응답만 잃은 제출은 일차 조회의 보상을 돌려준다', async () => {
    const blob = {
      arrayBuffer: async () => new TextEncoder().encode('png').buffer,
    } as unknown as Blob;
    const sha = await sha256Hex(blob);
    mocks.upload.mockResolvedValue({ ...REF, pngSha256: sha });
    mocks.submit.mockRejectedValue(new Error('network'));
    mocks.programDay.mockResolvedValue({
      submitted: true,
      handwritingImageUrl: 'https://img.test/a.png',
      reward: { exp: 10 },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, blob: async () => blob })
    );
    const result = setup();
    let reward: unknown;
    await act(async () => {
      reward = await result.current.submit(input);
    });
    expect(reward).toEqual({ exp: 10 });
    vi.unstubAllGlobals();
  });
});
