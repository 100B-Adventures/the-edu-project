import { afterEach, describe, expect, it } from 'vitest';

import { measurePinBox } from './use-pin-box';

const put = (
  node: Element,
  left: number,
  top: number,
  width: number,
  height: number
) => {
  node.getBoundingClientRect = () =>
    ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
    }) as DOMRect;
};
const find = (selector: string) => document.querySelector(selector)!;
const host = (inner: string) => {
  document.body.innerHTML = `<div id="host">${inner}</div>`;
  return document.getElementById('host')!;
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('핀 좌표의 기준 상자', () => {
  it('필기판: 필기판의 왼쪽 위와 폭, 높이는 그림의 비', () => {
    const node = host('<div data-testid="solution-drawing-surface"></div>');
    put(node, 100, 50, 700, 900);
    put(find('[data-testid="solution-drawing-surface"]'), 112, 90, 660, 800);
    expect(measurePinBox(node, 0.75)).toEqual({
      left: 12,
      top: 40,
      width: 660,
      height: 495,
      hostWidth: 700,
    });
  });

  it('사진 배경(object-contain): 칸 안에서 가운데 맞춘 사진 자리', () => {
    const node = host(
      '<div data-testid="solution-drawing-surface"><img data-testid="pad-paper-photo"></div>'
    );
    put(node, 100, 50, 700, 900);
    put(find('[data-testid="solution-drawing-surface"]'), 110, 60, 600, 800);
    const photo = find('img') as HTMLImageElement;
    put(photo, 110, 60, 600, 400);
    Object.defineProperty(photo, 'naturalWidth', { value: 300 });
    Object.defineProperty(photo, 'naturalHeight', { value: 600 });
    expect(measurePinBox(node, 2)).toEqual({
      left: 210,
      top: 10,
      width: 200,
      height: 400,
      hostWidth: 700,
    });
  });

  it('전체 화면: 커진 필기판을 다시 재면 비율 0~1 이 같은 그림 자리를 가리킨다', () => {
    const node = host('<div data-testid="solution-drawing-surface"></div>');
    const surface = find('[data-testid="solution-drawing-surface"]');
    put(node, 0, 0, 1440, 900);
    put(surface, 40, 80, 1360, 1800);
    const box = measurePinBox(node, 0.5)!;
    expect(box).toMatchObject({ left: 40, top: 80, width: 1360, height: 680 });
  });
});
