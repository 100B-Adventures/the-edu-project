import { solutionNoteRepository } from '@/entities/solution-note';
import { submitSolutionNote } from '@/features/solution-note/submit-solution-note';
import { AxiosError } from 'axios';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/entities/handwriting', () => ({
  handwritingRepository: { uploadHandwriting: vi.fn().mockResolvedValue({}) },
  settleDeferredStrokes: vi.fn(),
}));

const failure = (code: string) =>
  new AxiosError('x', 'x', undefined, undefined, {
    data: { code },
  } as never);

const submit = () =>
  submitSolutionNote(
    { attemptId: 1, strokes: [], elapsedSeconds: 3, idempotencyKey: 'k' },
    async () => true
  );

describe('풀이노트 만들기 저장소 실패', () => {
  const create = vi.spyOn(solutionNoteRepository, 'create');

  it('저장소에 잠시 닿지 못하면 같은 키로 한 번 더 보낸다', async () => {
    create.mockReset();
    create
      .mockRejectedValueOnce(failure('HANDWRITING_STORAGE_UNAVAILABLE'))
      .mockResolvedValueOnce({
        solutionNoteId: 5,
        preselectedStuckReasons: [],
      } as never);
    await expect(submit()).resolves.toMatchObject({ solutionNoteId: 5 });
    expect(create.mock.calls.map((call) => call[1])).toEqual(['k', 'k']);
  });

  it('데이터가 틀렸다는 400 은 다시 보내지 않는다', async () => {
    create.mockReset();
    create.mockRejectedValue(failure('HANDWRITING_INVALID'));
    await expect(submit()).rejects.toBeInstanceOf(AxiosError);
    expect(create).toHaveBeenCalledTimes(1);
  });
});
