import { handwritingRepository } from '@/entities/handwriting';
import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/shared/api', async (actual) => ({
  ...(await actual<typeof import('@/shared/api')>()),
  api: { private: http },
}));

const quiet = expect.objectContaining({ suppressGlobalErrorToast: true });
const fail = () => Promise.reject(new Error('500'));

/** 58일 제출 실패는 노트 칸 안내문 하나만 뜬다. 이 흐름의 요청마다 공통 토스트를 끈다. */
describe('58일 제출 흐름의 공통 토스트', () => {
  beforeEach(() => {
    http.get.mockReset().mockImplementation(fail);
    http.post.mockReset().mockImplementation(fail);
  });

  test('필기를 올린 뒤의 제출 호출만 실패해도 끈다', async () => {
    await expect(
      slice3Repository.submitProgramDay(3, '노트', ['3일차'], {} as never)
    ).rejects.toThrow();
    expect(http.post.mock.calls[0]?.[2]).toEqual(quiet);
  });

  test('실패 뒤 일차를 다시 읽을 때도 고른 쪽만 끈다', async () => {
    await expect(
      slice3Repository.programDay(3, { quietErrors: true })
    ).rejects.toThrow();
    await expect(slice3Repository.programDay(3)).rejects.toThrow();
    expect(http.get.mock.calls[0]?.[1]).toEqual(quiet);
    expect(http.get.mock.calls[1]?.[1]).toBeUndefined();
  });

  test('동의 조회·기록은 고른 쪽만 끄고 기본은 토스트를 둔다', async () => {
    const q = { quietErrors: true };
    await expect(handwritingRepository.getConsent('X', q)).rejects.toThrow();
    await expect(handwritingRepository.grantConsent('X', q)).rejects.toThrow();
    await expect(handwritingRepository.grantConsent('X')).rejects.toThrow();
    expect(http.get.mock.calls[0]?.[1]).toEqual(quiet);
    expect(http.post.mock.calls[0]?.[2]).toEqual(quiet);
    expect(http.post.mock.calls[1]?.[2]).toBeUndefined();
  });
});
