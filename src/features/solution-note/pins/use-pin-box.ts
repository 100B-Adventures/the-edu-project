import { type RefObject, useEffect, useState } from 'react';

import type { Box } from './pin-model';

export type PinBox = Box & { hostWidth: number };

const SURFACE = '[data-testid="solution-drawing-surface"]';

/** 그려진 풀이 그림의 자리(host 기준 px). 핀 좌표 0~1 은 이 상자에 대한 비율이다. */
export const measurePinBox = (host: HTMLElement, aspect: number): PinBox | null => {
  const base = host.getBoundingClientRect();
  const old = host.querySelector<HTMLElement>(
    '[data-testid="solution-old-paper"]'
  );
  const surface = old ? null : host.querySelector<HTMLElement>(SURFACE);
  const still = host.querySelector<HTMLElement>('img[alt="제출한 풀이"]');
  const target = old ?? surface ?? still;
  if (!target) return null;
  const rect = target.getBoundingClientRect();
  if (rect.width <= 0) return null;
  let left = rect.left - base.left;
  let top = rect.top - base.top;
  let width = rect.width;
  let height = rect.width * aspect;
  // 배경 그림으로 깐 풀이(object-contain)는 칸 가운데에 맞춰 들어간다.
  const photo = surface?.querySelector<HTMLImageElement>(
    '[data-testid="pad-paper-photo"]'
  );
  if (photo && photo.naturalWidth > 0) {
    const area = photo.getBoundingClientRect();
    const scale = Math.min(
      area.width / photo.naturalWidth,
      area.height / photo.naturalHeight
    );
    width = photo.naturalWidth * scale;
    height = photo.naturalHeight * scale;
    left = area.left - base.left + (area.width - width) / 2;
    top = area.top - base.top + (area.height - height) / 2;
  }
  return { left, top, width, height, hostWidth: base.width };
};

/** 그림의 세로/가로 비. 못 읽으면 'broken'(풀이 그림이 없는 것으로 본다). */
export const useImageAspect = (src: string | null | undefined) => {
  const [state, setState] = useState<{
    src: string;
    aspect: number | 'broken';
  }>();
  useEffect(() => {
    if (!src) return;
    const image = new window.Image();
    image.onload = () =>
      setState({ src, aspect: image.naturalHeight / image.naturalWidth });
    image.onerror = () => setState({ src, aspect: 'broken' });
    image.src = src;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [src]);
  return state && state.src === src ? state.aspect : undefined;
};

/** 폭 바꿈·보기 전환·전체 화면·필기판 다시 만들기 뒤에도 상자를 다시 잰다. */
export const usePinBox = (
  hostRef: RefObject<HTMLElement | null>,
  aspect: number | undefined,
  active: boolean
) => {
  const [box, setBox] = useState<PinBox | null>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !active || aspect === undefined) {
      setBox(null);
      return;
    }
    const update = () => {
      const next = measurePinBox(host, aspect);
      setBox((now) =>
        JSON.stringify(now) === JSON.stringify(next) ? now : next
      );
    };
    update();
    const resize =
      typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    const watch = () => {
      resize?.disconnect();
      resize?.observe(host);
      const surface = host.querySelector(SURFACE);
      if (surface) resize?.observe(surface);
    };
    watch();
    const tree = new MutationObserver(() => {
      watch();
      update();
    });
    tree.observe(host, { childList: true, subtree: true });
    window.addEventListener('resize', update);
    host.addEventListener('load', update, true);
    return () => {
      resize?.disconnect();
      tree.disconnect();
      window.removeEventListener('resize', update);
      host.removeEventListener('load', update, true);
    };
  }, [hostRef, aspect, active]);
  return box;
};
