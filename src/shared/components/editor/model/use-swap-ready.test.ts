import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useSwapReady } from './use-swap-ready';

const dom = (editorImages: string) => {
  const root = document.createElement('div');
  root.innerHTML = `<div data-static-body><img src="https://a.example/i"></div><div data-editor-body><div class="ProseMirror">${editorImages}</div></div>`;
  return { current: root };
};

const setComplete = (root: HTMLElement) =>
  Object.defineProperty(
    root.querySelector('[data-editor-body] img'),
    'complete',
    { value: true }
  );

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
});
