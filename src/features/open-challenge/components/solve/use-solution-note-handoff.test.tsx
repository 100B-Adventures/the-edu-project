import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { useSolutionNoteHandoff } from './use-solution-note-handoff';

const mocks = vi.hoisted(() => ({
  submit: vi.fn(),
  ensureConsent: vi.fn(),
  push: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/features/solution-note/submit-solution-note', () => ({
  submitSolutionNote: mocks.submit,
}));
vi.mock('@/features/solution-note/use-handwriting-consent', () => ({
  useHandwritingConsent: () => ({
    ensureConsent: mocks.ensureConsent,
    consentDialog: null,
  }),
}));
vi.mock('@/shared/components/ui', () => ({ showBottomToast: vi.fn() }));

const shareDrawing = vi.fn();
const input = {
  challengeId: '7',
  attemptId: '11',
  strokes: [{}] as never,
  elapsedSeconds: 30,
  shareDrawing,
};
const run = async () => {
  const { result } = renderHook(() => useSolutionNoteHandoff());
  let outcome;
  await act(async () => {
    outcome = await result.current.handoff(input);
  });
  return outcome as unknown as Record<string, unknown>;
};
/** 노트 생성은 동의를 물은 뒤 실패한다. */
const failAfterConsent = async (_: unknown, ensure: () => Promise<boolean>) => {
  await ensure();
  throw new Error('create failed');
};

describe('useSolutionNoteHandoff 손글씨 공유와 저장 동의', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SLICE1', 'on');
    vi.clearAllMocks();
  });
  afterEach(() => vi.unstubAllEnvs());

  test('플래그 꺼짐: 지금처럼 공유하고 실패는 결과 화면에 넘긴다', async () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SLICE1', 'off');
    shareDrawing.mockResolvedValue({ strokes: [] });
    const outcome = await run();
    expect(shareDrawing).toHaveBeenCalledTimes(1);
    expect(outcome.drawingShareFailure).toEqual({ strokes: [] });
  });

  test('동의함 + 노트 생성 실패: 한 번 공유한다', async () => {
    mocks.ensureConsent.mockResolvedValue(true);
    mocks.submit.mockImplementation(failAfterConsent);
    const outcome = await run();
    expect(outcome.kind).toBe('fallback');
    expect(shareDrawing).toHaveBeenCalledTimes(1);
  });

  test.each([
    [
      '거절 + 노트 생성 실패',
      () => {
        mocks.ensureConsent.mockResolvedValue(false);
        mocks.submit.mockImplementation(failAfterConsent);
      },
    ],
    [
      '동의를 확인하기 전에 실패',
      () => mocks.submit.mockRejectedValue(new Error('early')),
    ],
  ])('%s: 공유하지 않고 공유 실패 안내도 없다', async (_, arrange) => {
    arrange();
    const outcome = await run();
    expect(shareDrawing).not.toHaveBeenCalled();
    expect(outcome.drawingShareFailure).toBeUndefined();
  });

  test('노트는 만들었지만 획을 저장하지 않았으면(strokesSaved=false) 공유하지 않는다', async () => {
    mocks.submit.mockResolvedValue({ solutionNoteId: 3, strokesSaved: false });
    const outcome = await run();
    expect(outcome.kind).toBe('navigated');
    expect(shareDrawing).not.toHaveBeenCalled();
  });

  test('서버가 다시 물은 뒤 거절하고 생성이 실패하면 공유하지 않는다', async () => {
    mocks.ensureConsent
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    mocks.submit.mockImplementation(
      async (_: unknown, ensure: (force?: boolean) => Promise<boolean>) => {
        await ensure();
        await ensure(true);
        throw new Error('create failed');
      }
    );
    const outcome = await run();
    expect(mocks.ensureConsent).toHaveBeenCalledTimes(2);
    expect(shareDrawing).not.toHaveBeenCalled();
    expect(outcome.drawingShareFailure).toBeUndefined();
  });

  test('다시 묻는 동의 창이 오류를 던지면 공유하지 않는다', async () => {
    mocks.ensureConsent
      .mockResolvedValueOnce(true)
      .mockRejectedValueOnce(new Error('consent failed'));
    mocks.submit.mockImplementation(
      async (_: unknown, ensure: (force?: boolean) => Promise<boolean>) => {
        await ensure();
        await ensure(true);
      }
    );
    const outcome = await run();
    expect(mocks.ensureConsent).toHaveBeenCalledTimes(2);
    expect(shareDrawing).not.toHaveBeenCalled();
    expect(outcome.drawingShareFailure).toBeUndefined();
  });

  test('노트를 만든 뒤에는 뒤 단계가 실패해도 다시 공유하지 않는다', async () => {
    mocks.submit.mockResolvedValue({ solutionNoteId: 3, strokesSaved: true });
    mocks.push.mockImplementation(() => {
      throw new Error('push');
    });
    await expect(run()).rejects.toThrow('push');
    expect(shareDrawing).toHaveBeenCalledTimes(1);
  });
});
