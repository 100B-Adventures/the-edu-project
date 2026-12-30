import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useSwapReady } from './use-swap-ready';

const node = (image: string) =>
  `<div class="resizable-image-wrapper">${image}</div>`;

const dom = (editorImages: string, extra = '') => {
  const root = document.createElement('div');
  root.innerHTML = `<div data-static-body>${node('<img src="https://a.example/i">')}${extra}</div><div data-editor-body><div class="ProseMirror">${editorImages && node(editorImages)}${extra}</div></div>`;
  return { current: root };
};

const setComplete = (root: HTMLElement) =>
  Object.defineProperty(
    root.querySelector('[data-editor-body] img'),
    'complete',
    { value: true }
  );

afterEach(() => vi.useRealTimers());

const frames = () => new Promise((resolve) => setTimeout(resolve, 100));

describe('useSwapReady', () => {
  it('편집기 그림이 다 읽히면 바꾼다', async () => {
    const ref = dom('<img src="https://a.example/i">');
    setComplete(ref.current);
    const { result } = renderHook(() => useSwapReady(true, ref));
    await waitFor(() => expect(result.current).toBe(true));
  });

  it.each([
    ['아직 그림이 없으면', ''],
    ['그림을 감추고 있으면', '<img class="hidden" src="https://a.example/i">'],
  ])('%s 바꾸지 않는다', async (_, images) => {
    const ref = dom(images);
    if (images) setComplete(ref.current);
    const { result } = renderHook(() => useSwapReady(true, ref));
    await frames();
    expect(result.current).toBe(false);
  });

  it('링크 미리보기 그림은 기다리지 않는다', async () => {
    const ref = dom(
      '<img src="https://a.example/i">',
      '<a class="link-preview"><img loading="lazy" src="https://a.example/og"></a>'
    );
    setComplete(ref.current);
    const { result } = renderHook(() => useSwapReady(true, ref));
    await waitFor(() => expect(result.current).toBe(true));
  });

  // 못 읽는 그림: 편집기 노드가 img 를 빼고 오류 상자를 그린다.
  it.each([
    ['안 읽히는 그림', '<img class="hidden" src="https://a.example/i">'],
    ['깨진 그림', '<p>이미지를 불러올 수 없습니다</p>'],
  ])('%s 이 있어도 5초 뒤에는 바꾼다', (_, images) => {
    vi.useFakeTimers();
    const ref = dom(images);
    const { result } = renderHook(() => useSwapReady(true, ref));
    act(() => void vi.advanceTimersByTime(4900));
    expect(result.current).toBe(false);
    act(() => void vi.advanceTimersByTime(200));
    expect(result.current).toBe(true);
  });
});
