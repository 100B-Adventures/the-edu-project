import { afterEach, describe, expect, it, vi } from 'vitest';

import { exportStrokesToBlob, exportStrokesToDataURL } from './export-image';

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

describe('T-EXP-2 내보내기 배율은 휴대폰에서 커지지 않게 막는다 (저장 7초 → 줄이기, QA b06295b)', () => {
  const sizes = (dpr: number, layout: { w: number; h: number }) => {
    vi.stubGlobal('devicePixelRatio', dpr);
    let width = 0;
    let height = 0;
    const ctx = {
      scale: vi.fn(),
      fillRect: vi.fn(),
      clearRect: vi.fn(),
      fillStyle: '',
    } as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(
      function (this: HTMLCanvasElement) {
        width = this.width;
        height = this.height;
        return 'data:';
      }
    );
    exportStrokesToDataURL([], { width: layout.w, height: layout.h });
    return { width, height };
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('T-EXP-2a 기기 배율 3 이어도 2배까지만 키운다', () => {
    expect(sizes(3, { w: 390, h: 800 })).toEqual({ width: 780, height: 1600 });
  });
  it('T-EXP-2b 아주 긴 노트는 물리 픽셀 총량(500만)을 넘지 않게 배율을 낮춘다', () => {
    const { width, height } = sizes(3, { w: 390, h: 6000 });
    expect(width * height).toBeLessThanOrEqual(5_000_000 * 1.02);
    expect(width).toBeGreaterThanOrEqual(390);
  });
});

describe('T-EXP-3 사진과 바탕은 획을 그린 뒤에도 그림에 남는다(renderStrokes 가 캔버스를 비운다)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('비우기 다음에 위 사진, 아래 사진, 흰 바탕 순서로 뒤에 깐다', () => {
    const calls: string[] = [];
    const ctx = {
      scale: vi.fn(),
      clearRect: () => calls.push('clear'),
      fillRect: () => calls.push(`fill:${ctx.globalCompositeOperation}`),
      drawImage: (image: { id: string }) =>
        calls.push(`${image.id}:${ctx.globalCompositeOperation}`),
      fillStyle: '',
      globalCompositeOperation: 'source-over',
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:');
    const photo = (id: string) => ({
      image: { id, width: 1, height: 1 } as never,
      x: 0,
      y: 0,
      w: 1,
      h: 1,
    });
    exportStrokesToDataURL([], {
      width: 10,
      height: 10,
      photos: [photo('lower'), photo('upper')],
    });
    expect(calls).toEqual([
      'clear',
      'upper:destination-over',
      'lower:destination-over',
      'fill:destination-over',
    ]);
  });
});
