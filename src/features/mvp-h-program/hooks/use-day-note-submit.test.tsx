import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { useDayNoteSubmit } from './use-day-note-submit';

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  submit: vi.fn(),
  programDay: vi.fn(),
  ensureConsent: vi.fn(),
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
  useHandwritingConsent: () => ({
    ensureConsent: mocks.ensureConsent,
    consentDialog: null,
  }),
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
const run = (result: ReturnType<typeof setup>, next = input) =>
  act(() => result.current.submit(next));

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
    expect(mocks.upload).toHaveBeenCalledWith({
      strokes: input.strokes,
      appendPhotos: [],
      pngOnly: false,
    });
    expect(mocks.submit).toHaveBeenCalledWith(
      3,
      input.noteBody,
      input.referenceAnchors,
      REF
    );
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

  test('서버가 이미 받았는데 응답만 잃었으면 성공이다', async () => {
    mocks.submit.mockRejectedValue(new Error('network'));
    mocks.programDay.mockResolvedValue({ submitted: true });
    await expect(run(setup())).resolves.toBeUndefined();
  });
});
