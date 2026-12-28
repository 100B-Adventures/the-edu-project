import { PinMarker } from '@/features/note-pin/ui/pin-marker';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { TodayTaskPhoto } from './today-task-photo';

const photo = { url: '/note.png', alt: '노트' };

const load = (width: number, height: number) => {
  const image = screen.getByTestId('task-photo');
  Object.defineProperty(image, 'naturalWidth', { value: width });
  Object.defineProperty(image, 'naturalHeight', { value: height });
  fireEvent.load(image);
  return image;
};

describe('TodayTaskPhoto (today 첫 할 일 노트 그림)', () => {
  beforeAll(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(738);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
  });
  afterAll(() => vi.restoreAllMocks());

  it('T-PHOTO-1 창 높이는 300(폰 220)이고 그림 크기를 알기 전에는 핀을 얹지 않는다', () => {
    render(
      <TodayTaskPhoto
        photo={photo}
        pins={[{ n: 1, x: 0.5, y: 0.7 }]}
      />
    );
    expect(screen.getByTestId('task-photo-box')).toHaveClass(
      'h-55',
      'shell:h-75',
      'overflow-hidden'
    );
    expect(screen.queryByTestId('task-pin')).toBeNull();
  });

  it('T-PHOTO-2 잘린 곳의 핀은 그림을 옮겨 보이고 그림의 같은 자리를 가리킨다', () => {
    render(
      <TodayTaskPhoto
        photo={photo}
        pins={[{ n: 1, x: 0.5, y: 0.7 }]}
      />
    );
    const image = load(738, 1042);
    const pin = screen.getByTestId('task-pin');
    const imageTop = parseFloat(image.style.top);
    const pinTop = parseFloat(pin.style.top);
    expect(imageTop).toBeLessThan(0);
    expect(pinTop - imageTop).toBeCloseTo(0.7 * 1042);
    expect(pinTop - 22).toBeGreaterThanOrEqual(0);
    expect(pinTop + 29).toBeLessThanOrEqual(300);
  });

  it('T-PHOTO-3 그림을 못 불러오면 칸을 접고 핀도 없다', () => {
    render(
      <TodayTaskPhoto
        photo={photo}
        pins={[{ n: 1, x: 0.5, y: 0.5 }]}
      />
    );
    fireEvent.error(screen.getByTestId('task-photo'));
    expect(screen.queryByTestId('task-photo-box')).toBeNull();
    expect(screen.queryByTestId('task-pin')).toBeNull();
  });

  it('T-PHOTO-4 1픽셀 그림이면 칸을 접고 핀도 없다', () => {
    render(
      <TodayTaskPhoto
        photo={photo}
        pins={[{ n: 1, x: 0.5, y: 0.5 }]}
      />
    );
    load(1, 1);
    expect(screen.queryByTestId('task-photo-box')).toBeNull();
    expect(screen.queryByTestId('task-pin')).toBeNull();
  });

  it('T-PHOTO-5 같은 좌표의 핀 가운데가 노트 보기와 그림의 같은 비율에 온다', () => {
    const at = { x: 0.3, y: 0.2 };
    render(
      <>
        <TodayTaskPhoto
          photo={photo}
          pins={[{ n: 1, ...at }]}
        />
        <PinMarker
          index={1}
          {...at}
          resolved={false}
          kind="TEACHER"
        />
      </>
    );
    const image = load(738, 1042);
    const pin = screen.getByTestId('task-pin');
    const marker = screen.getByTestId('pin-marker');
    const ratio = (side: 'left' | 'top', size: 'width' | 'height') =>
      (parseFloat(pin.style[side]) - parseFloat(image.style[side])) /
      parseFloat(image.style[size]);
    expect(ratio('left', 'width') * 100).toBeCloseTo(
      parseFloat(marker.style.left)
    );
    expect(ratio('top', 'height') * 100).toBeCloseTo(
      parseFloat(marker.style.top)
    );
    // 두 표식 모두 그 점을 가운데에 둔다(왼쪽 위에 두면 다른 줄을 가리킨다)
    [pin, marker].forEach((element) =>
      expect(element).toHaveClass('-translate-x-1/2', '-translate-y-1/2')
    );
  });
});
