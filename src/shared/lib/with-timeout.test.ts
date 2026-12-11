import { afterEach, describe, expect, it, vi } from 'vitest';

import { withTimeout } from './with-timeout';

describe('withTimeout (N-7·N-9 끝없이 도는 제출·저장 방지)', () => {
  afterEach(() => vi.useRealTimers());

  it('T-WT-1 제한 안에 끝나면 결과를 그대로 돌려준다', async () => {
    await expect(withTimeout(Promise.resolve(7), 1000, '늦어요')).resolves.toBe(
      7
    );
  });

  it('T-WT-2 끝나지 않으면 제한 시간 뒤 메시지와 함께 거절한다', async () => {
    vi.useFakeTimers();
    const pending = withTimeout(new Promise<number>(() => {}), 5000, '늦어요');
    const caught = expect(pending).rejects.toThrow('늦어요');
    await vi.advanceTimersByTimeAsync(5000);
    await caught;
  });

  it('T-WT-3 원래 거절은 그대로 전달한다', async () => {
    await expect(
      withTimeout(Promise.reject(new Error('원래 오류')), 1000, '늦어요')
    ).rejects.toThrow('원래 오류');
  });
});
