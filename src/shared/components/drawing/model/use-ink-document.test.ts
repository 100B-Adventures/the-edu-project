import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Stroke } from '../types';
import { INK_HISTORY_LIMIT, useInkDocument } from './use-ink-document';

const stroke = (id: string): Stroke => ({
  id,
  pageNumber: 0,
  points: [
    { x: 0.1, y: 0.1 },
    { x: 0.5, y: 0.5 },
  ],
  color: '#1d1f23',
  size: 4,
  tool: 'pen',
});

const ids = (list: Stroke[]) => list.map((s) => s.id);

describe('TC-320-08 / TC-320-U4 한 기록: 되돌리기·다시 하기', () => {
  it('[정상] 획 긋기·지우기를 6번 되돌리면 시작 전, 6번 다시 하면 마지막 상태로 한 번에 하나씩 원복된다', () => {
    const { result } = renderHook(() => useInkDocument());
    const snapshots: string[][] = [[]];
    const step = (fn: () => void) => {
      act(fn);
      snapshots.push(ids(result.current.strokes));
    };
    step(() => result.current.addStroke(stroke('s1')));
    step(() => result.current.addStroke(stroke('s2')));
    step(() => result.current.addStroke(stroke('s3')));
    // 지우개 한 번 문지름: s2 를 조각 둘로 쪼갠다
    step(() =>
      result.current.commitErase([
        result.current.strokes[0]!,
        stroke('s2a'),
        stroke('s2b'),
        result.current.strokes[2]!,
      ])
    );
    step(() => result.current.addStroke(stroke('s4')));
    step(() => result.current.eraseStrokes(['s1']));

    for (let k = 1; k <= 6; k++) {
      act(() => result.current.undo());
      expect(ids(result.current.strokes), `되돌리기 ${k}번`).toEqual(
        snapshots[6 - k]
      );
    }
    expect(result.current.canUndo).toBe(false);
    for (let k = 1; k <= 6; k++) {
      act(() => result.current.redo());
      expect(ids(result.current.strokes), `다시 하기 ${k}번`).toEqual(
        snapshots[k]
      );
    }
    expect(result.current.canRedo).toBe(false);
  });

  it('[정상] 되돌린 뒤 새 획을 그으면 다시 하기 기록이 비고 단추가 흐려진다', () => {
    const { result } = renderHook(() => useInkDocument());
    act(() => result.current.addStroke(stroke('a')));
    act(() => result.current.undo());
    expect(result.current.canRedo).toBe(true);
    act(() => result.current.addStroke(stroke('b')));
    expect(result.current.canRedo).toBe(false);
  });

  it('[거절] 기록이 0이면 되돌리기·다시 하기는 아무 일도 없다', () => {
    const { result } = renderHook(() => useInkDocument());
    const before = result.current.strokes;
    act(() => result.current.undo());
    act(() => result.current.redo());
    expect(result.current.strokes).toBe(before);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
  });

  it('[경계] 순효과가 0인 문지름(아무 획도 안 닿음)은 기록 줄을 만들지 않는다', () => {
    const { result } = renderHook(() => useInkDocument());
    act(() => result.current.addStroke(stroke('a')));
    const count = result.current.undoCount;
    act(() => result.current.commitErase(result.current.strokes));
    act(() => result.current.eraseStrokes(['없는-id']));
    expect(result.current.undoCount).toBe(count);
  });

  it('[경계] 101번째 동작이 쌓이면 가장 오래된 한 줄이 빠져, 100번 되돌려도 1번째 동작 직후에서 멈춘다', () => {
    const { result } = renderHook(() => useInkDocument());
    for (let i = 1; i <= INK_HISTORY_LIMIT + 1; i++) {
      act(() => result.current.addStroke(stroke(`s${i}`)));
    }
    expect(result.current.undoCount).toBe(INK_HISTORY_LIMIT);
    for (let i = 0; i < INK_HISTORY_LIMIT; i++)
      act(() => result.current.undo());
    expect(result.current.canUndo).toBe(false);
    expect(ids(result.current.strokes)).toEqual(['s1']);
  });

  it('[정상] 자동 저장이 부르는 set 은 새로 불러온 것으로 치고 기록을 비운다(화면을 떠났다 열면 기록 0)', () => {
    const { result } = renderHook(() => useInkDocument());
    act(() => result.current.addStroke(stroke('a')));
    act(() => result.current.setStrokes([stroke('loaded')]));
    expect(result.current.canUndo).toBe(false);
    expect(ids(result.current.strokes)).toEqual(['loaded']);
  });
});
