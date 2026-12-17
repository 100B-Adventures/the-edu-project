import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Stroke } from '../types';
import { useStrokes } from './use-strokes';

const stroke = (id: string): Stroke => ({
  id,
  pageNumber: 0,
  points: [
    { x: 0.1, y: 0.1 },
    { x: 0.5, y: 0.5 },
  ],
  color: '#1a1a1a',
  size: 4,
  tool: 'pen',
});

describe('F5 되돌리기 계약', () => {
  it('[F5-UNDO-1 정상] 획을 그은 뒤 되돌리면 획이 없어지고 되돌리기가 꺼진다', () => {
    const { result } = renderHook(() => useStrokes());
    act(() => result.current.addStroke(stroke('a')));
    expect(result.current.strokes).toHaveLength(1);
    expect(result.current.canUndo).toBe(true);
    act(() => result.current.undo());
    expect(result.current.strokes).toHaveLength(0);
    expect(result.current.canUndo).toBe(false);
  });

  it('[F5-UNDO-2 정상] 지운 획도 되돌리면 원래 자리로 돌아온다', () => {
    const { result } = renderHook(() => useStrokes());
    act(() => result.current.addStroke(stroke('a')));
    act(() => result.current.eraseStrokes(['a']));
    expect(result.current.strokes).toHaveLength(0);
    act(() => result.current.undo());
    expect(result.current.strokes.map((s) => s.id)).toEqual(['a']);
  });

  it('[F5-UNDO-3 거절] 아무것도 안 그린 상태에서 되돌려도 아무 일이 없다', () => {
    const { result } = renderHook(() => useStrokes());
    act(() => result.current.undo());
    expect(result.current.strokes).toHaveLength(0);
  });
});
