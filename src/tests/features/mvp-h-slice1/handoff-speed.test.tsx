import { solutionNoteRepository } from '@/entities/solution-note';
import { useSolutionNoteHandoff } from '@/features/open-challenge/components/solve/use-solution-note-handoff';
import { submitSolutionNote } from '@/features/solution-note/submit-solution-note';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/shared/lib/mvp-h-slice', () => ({ isMvpHSliceEnabled: () => true }));
vi.mock('@/features/solution-note/use-handwriting-consent', () => ({
  useHandwritingConsent: () => ({
    ensureConsent: vi.fn(),
    consentDialog: null,
  }),
}));
vi.mock('@/features/solution-note/submit-solution-note', () => ({
  submitSolutionNote: vi.fn(),
}));

const input = {
  challengeId: '1',
  attemptId: '2',
  strokes: [{}] as never,
  elapsedSeconds: 800,
  overdue: true,
};

const run = async (shareDrawing: () => Promise<undefined>) => {
  const { result } = renderHook(() => useSolutionNoteHandoff());
  await act(async () => {
    await result.current.handoff({ ...input, shareDrawing });
  });
};

describe('제출 뒤 풀이노트로 넘어가기', () => {
  const save = vi.spyOn(solutionNoteRepository, 'saveStuckReasons');

  beforeEach(() => {
    save.mockReset().mockResolvedValue(undefined as never);
  });

  it('서버가 오래 걸림을 이미 골랐으면 다시 저장하지 않는다', async () => {
    vi.mocked(submitSolutionNote).mockResolvedValue({
      solutionNoteId: 7,
      strokesSaved: false,
      preselectedStuckReasons: ['TOOK_LONG'],
    });
    await run(vi.fn());
    expect(save).not.toHaveBeenCalled();
  });

  it('서버가 안 골랐으면 화면이 저장한다', async () => {
    vi.mocked(submitSolutionNote).mockResolvedValue({
      solutionNoteId: 7,
      strokesSaved: false,
      preselectedStuckReasons: [],
    });
    await run(vi.fn());
    expect(save).toHaveBeenCalledWith(7, ['TOOK_LONG']);
  });
});
