import { submitSolutionNote } from '@/features/solution-note/submit-solution-note';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  upload: vi.fn(),
}));

vi.mock('@/entities/solution-note', () => ({
  solutionNoteRepository: { create: mocks.create },
}));
vi.mock('@/entities/handwriting', () => ({
  handwritingRepository: { uploadHandwriting: mocks.upload },
  settleDeferredStrokes: vi.fn(),
}));

const handwriting = { pngMediaId: 1, strokesMediaId: null };

describe('풀이노트 생성 요청에 종이 풀이 사진(mediaIds)을 싣는다', () => {
  it('사진이 있으면 요청 본문에 mediaIds 가 포함된다', async () => {
    mocks.upload.mockResolvedValue(handwriting);
    mocks.create.mockResolvedValue({ solutionNoteId: 7, handwriting });
    await submitSolutionNote(
      {
        attemptId: 21,
        strokes: [],
        elapsedSeconds: 30,
        mediaIds: ['m-1', 'm-2'],
        idempotencyKey: 'sn-4167-21',
      },
      async () => true
    );
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        challengeAttemptId: 21,
        mediaIds: ['m-1', 'm-2'],
      }),
      'sn-4167-21',
      { quietErrorCode: 'HANDWRITING_STORAGE_UNAVAILABLE' }
    );
  });

  it('사진이 없으면 mediaIds 필드를 보내지 않는다(기존 요청과 같다)', async () => {
    mocks.upload.mockResolvedValue(handwriting);
    mocks.create.mockResolvedValue({ solutionNoteId: 8, handwriting });
    await submitSolutionNote(
      {
        attemptId: 22,
        strokes: [],
        elapsedSeconds: 10,
        mediaIds: [],
        idempotencyKey: 'sn-4167-22',
      },
      async () => true
    );
    const body = mocks.create.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect('mediaIds' in body).toBe(false);
  });
});
