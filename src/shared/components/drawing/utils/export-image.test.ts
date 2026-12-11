import { afterEach, describe, expect, it, vi } from 'vitest';

import { exportStrokesToBlob } from './export-image';

describe('T-EXP-1 exportStrokesToBlob 은 toBlob 이 끝내 안 돌아와도 멈추지 않는다', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('콜백이 오지 않으면 15초 뒤 실패로 끝난다(저장 버튼이 요청 없이 계속 도는 것 방지)', async () => {
    vi.useFakeTimers();
    const ctx = {
      scale: vi.fn(),
      fillRect: vi.fn(),
      clearRect: vi.fn(),
      fillStyle: '',
    } as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(() => {
      // 콜백을 부르지 않는다.
    });

    const result = exportStrokesToBlob([]);
    const assertion = expect(result).rejects.toThrow('너무 오래 걸려요');
    await vi.advanceTimersByTimeAsync(15_001);
    await assertion;
  });
});
