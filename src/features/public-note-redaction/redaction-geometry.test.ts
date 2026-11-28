import { describe, expect, it } from 'vitest';

import {
  clampPixelRect,
  clientPointToImagePixel,
  createPixelRect,
  findTopmostRectangle,
  movePixelRect,
} from './redaction-geometry';

const imageSize = { width: 375, height: 324 };

describe('TC-REDACT-01 원본 픽셀 좌표 계약', () => {
  it('[정상] 390px 터치 표시 좌표를 원본 이미지 좌표로 환산한다', () => {
    const point = clientPointToImagePixel(
      { x: 39, y: 33.696 },
      { left: 0, top: 0, width: 390, height: 336.96 },
      imageSize
    );

    expect(point.x).toBeCloseTo(37.5, 5);
    expect(point.y).toBeCloseTo(32.4, 5);
  });

  it('[경계] 역방향 드래그를 바깥쪽 픽셀 경계로 정규화한다', () => {
    expect(
      createPixelRect(
        'rect-1',
        { x: 187.5, y: 162 },
        { x: 37.5, y: 32.4 },
        imageSize
      )
    ).toEqual({ id: 'rect-1', x: 37, y: 32, width: 151, height: 130 });
  });

  it('[거절] 면적이 없는 드래그는 영역을 만들지 않는다', () => {
    expect(
      createPixelRect(
        'rect-1',
        { x: 10, y: 10 },
        { x: 10, y: 10 },
        imageSize
      )
    ).toBeNull();
    expect(
      createPixelRect(
        'rect-fractional',
        { x: 37.5, y: 32.4 },
        { x: 37.5, y: 32.4 },
        imageSize
      )
    ).toBeNull();
  });

  it('[경계] 이동한 사각형은 원본 픽셀 범위를 벗어나지 않는다', () => {
    const moved = movePixelRect(
      { id: 'rect-1', x: 20, y: 30, width: 100, height: 80 },
      { x: 350, y: -20 },
      imageSize
    );

    expect(moved).toEqual({
      id: 'rect-1',
      x: 275,
      y: 0,
      width: 100,
      height: 80,
    });
  });

  it('[경계] 초기 영역을 이미지 안으로 자르고 완전히 벗어나면 버린다', () => {
    expect(
      clampPixelRect(
        { id: 'rect-1', x: -10, y: 300, width: 40, height: 60 },
        imageSize
      )
    ).toEqual({ id: 'rect-1', x: 0, y: 300, width: 30, height: 24 });
    expect(
      clampPixelRect(
        { id: 'rect-2', x: 500, y: 500, width: 10, height: 10 },
        imageSize
      )
    ).toBeNull();
  });

  it('[정상] 겹친 영역은 가장 나중에 그린 영역을 이동 대상으로 고른다', () => {
    const bottom = { id: 'bottom', x: 0, y: 0, width: 100, height: 100 };
    const top = { id: 'top', x: 20, y: 20, width: 40, height: 40 };

    expect(findTopmostRectangle([bottom, top], { x: 30, y: 30 })).toEqual(
      top
    );
  });
});

