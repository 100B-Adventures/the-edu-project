import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { usePhotoMenuTop } from './use-photo-menu-top';

const PAPER = { w: 600, h: 1200 };

/** scrolled = 종이 위쪽이 화면 밖으로 올라간 px. 화면 높이는 jsdom 기본 768. */
const menuTop = (scrolled: number, photo: { y: number; h: number }) => {
  const el = document.createElement('div');
  el.getBoundingClientRect = () =>
    ({
      top: -scrolled,
      height: PAPER.h,
      bottom: PAPER.h - scrolled,
    }) as DOMRect;
  const ref = { current: el };
  return renderHook(() => usePhotoMenuTop(ref, PAPER, photo)).result.current;
};

describe('사진 빼기 메뉴 자리', () => {
  afterEach(() => document.body.replaceChildren());

  it('사진 위 56px 이 보이면 위에 둔다', () => {
    expect(menuTop(0, { y: 100, h: 300 })).toBe(-56);
  });

  it('위가 모자라고 아래가 보이면 사진 아래에 둔다', () => {
    expect(menuTop(0, { y: 20, h: 300 })).toBe(308);
  });

  it('위아래가 모두 화면 밖이면 보이는 띠 맨 위(사진 안)에 둔다', () => {
    expect(menuTop(200, { y: 20, h: 1100 })).toBe(188);
  });

  it('사진이 화면 위로 다 올라가면 메뉴도 사진을 따라간다', () => {
    expect(menuTop(400, { y: 20, h: 300 })).toBe(308);
  });

  it('사진이 화면 아래에 있으면 메뉴도 사진을 따라간다', () => {
    expect(menuTop(0, { y: 900, h: 200 })).toBe(-56);
  });

  const addTopBar = (bottom: number) => {
    const bar = document.createElement('div');
    bar.setAttribute('data-ink-top-bar', '');
    bar.getBoundingClientRect = () =>
      ({ top: 0, bottom, height: bottom }) as DOMRect;
    document.body.append(bar);
  };

  it('위에 붙은 막대가 가리면 그 아래에 둔다', () => {
    addTopBar(56);
    expect(menuTop(200, { y: 20, h: 1100 })).toBe(244);
  });

  it('위 막대가 둘이면 더 아래까지 가리는 쪽을 뺀다', () => {
    addTopBar(56);
    addTopBar(112);
    expect(menuTop(200, { y: 20, h: 1100 })).toBe(300);
  });
});
