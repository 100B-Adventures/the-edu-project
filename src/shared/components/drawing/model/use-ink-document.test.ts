import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Stroke } from '../types';
import {
  INK_HISTORY_LIMIT,
  initialInkDocState,
  inkDocReducer,
  useInkDocument,
} from './use-ink-document';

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

describe('FDD §6.1 기록은 변경분만 담는다(메모리는 문서의 획 수와 무관)', () => {
  const entryStrokeRefs = (state: ReturnType<typeof inkDocReducer>) =>
    state.undoStack.reduce(
      (sum, e) =>
        sum +
        (e.k === 'stroke-add'
          ? 1
          : e.k === 'erase'
            ? e.removed.length + e.added.length
            : 0),
      0
    );

  it('[정상] 획 2000개짜리 문서와 10개짜리 문서가 같은 100동작을 쌓아도 기록이 붙잡은 획 수가 같다(상한 100)', () => {
    const build = (base: number) => {
      let state = inkDocReducer(initialInkDocState, {
        type: 'set',
        strokes: Array.from({ length: base }, (_, i) => stroke(`b${i}`)),
      });
      for (let i = 0; i < 130; i++)
        state = inkDocReducer(state, { type: 'add', stroke: stroke(`n${i}`) });
      return state;
    };
    const big = build(2000);
    const small = build(10);
    expect(big.undoStack).toHaveLength(INK_HISTORY_LIMIT);
    expect(entryStrokeRefs(big)).toBe(INK_HISTORY_LIMIT);
    expect(entryStrokeRefs(big)).toBe(entryStrokeRefs(small));
  });

  it('[정상] 지우개 줄은 지워진 획과 새 조각만 담고(문서 나머지는 안 담고), 되돌리기·다시 하기가 순서까지 원복한다', () => {
    let state = inkDocReducer(initialInkDocState, {
      type: 'set',
      strokes: Array.from({ length: 500 }, (_, i) => stroke(`k${i}`)),
    });
    const before = state.strokes;
    const next = [
      ...before.slice(0, 250),
      stroke('k250a'),
      stroke('k250b'),
      ...before.slice(251),
    ];
    state = inkDocReducer(state, { type: 'commit', next });
    expect(entryStrokeRefs(state)).toBe(3);
    const after = state.strokes;
    state = inkDocReducer(state, { type: 'undo' });
    expect(ids(state.strokes)).toEqual(ids(before));
    state = inkDocReducer(state, { type: 'redo' });
    expect(ids(state.strokes)).toEqual(ids(after));
  });

  it('[정상] 여러 획을 한 번에 지운 줄도 원래 자리로 돌아간다', () => {
    let state = inkDocReducer(initialInkDocState, {
      type: 'set',
      strokes: ['a', 'b', 'c', 'd', 'e'].map(stroke),
    });
    state = inkDocReducer(state, { type: 'erase', ids: ['b', 'd'] });
    expect(ids(state.strokes)).toEqual(['a', 'c', 'e']);
    state = inkDocReducer(state, { type: 'undo' });
    expect(ids(state.strokes)).toEqual(['a', 'b', 'c', 'd', 'e']);
    state = inkDocReducer(state, { type: 'redo' });
    expect(ids(state.strokes)).toEqual(['a', 'c', 'e']);
  });

  it('[거절] 아무 변화가 없는 지움·같은 목록 확정은 기록을 만들지 않는다', () => {
    let state = inkDocReducer(initialInkDocState, {
      type: 'set',
      strokes: ['a', 'b'].map(stroke),
    });
    state = inkDocReducer(state, { type: 'erase', ids: ['zzz'] });
    state = inkDocReducer(state, { type: 'commit', next: state.strokes });
    expect(state.undoStack).toHaveLength(0);
  });
});

describe('TC-320-07 획과 사진이 한 기록을 쓴다(AC-85l, FDD §6.1)', () => {
  const photo = (id: string, extra = {}) => ({
    id,
    mediaId: `m-${id}`,
    x: 0.1,
    y: 0.1,
    w: 0.5,
    ar: 0.75,
    bytes: 100,
    ...extra,
  });

  it('[정상] 획 → 사진 붙이기 → 사진 옮기기 → 사진 빼기 를 거꾸로 되돌리면 한 번에 하나씩 원복되고, 다시 하면 되살아난다', () => {
    const { result } = renderHook(() => useInkDocument());
    act(() => result.current.addStroke(stroke('s1')));
    act(() => result.current.addPhoto(photo('p1')));
    expect(result.current.photos.map((p) => p.id)).toEqual(['p1']);
    expect(result.current.selectedPhotoId).toBe('p1');
    act(() => result.current.patchPhotoBox('p1', { x: 0.3, y: 0.3, w: 0.5 }));
    act(() => result.current.removePhoto('p1'));
    expect(result.current.photos).toHaveLength(0);
    expect(result.current.strokes).toHaveLength(1);

    act(() => result.current.undo());
    expect(result.current.photos[0]?.x).toBeCloseTo(0.3);
    act(() => result.current.undo());
    expect(result.current.photos[0]?.x).toBeCloseTo(0.1);
    act(() => result.current.undo());
    expect(result.current.photos).toHaveLength(0);
    expect(result.current.strokes).toHaveLength(1);
    act(() => result.current.undo());
    expect(result.current.strokes).toHaveLength(0);
    act(() => result.current.redo());
    act(() => result.current.redo());
    expect(result.current.photos).toHaveLength(1);
  });

  it('[정상] 토스트 되돌리기 = 막대 되돌리기(FDD §6.1 마지막 기록 취소): 방금 뺀 사진이 같은 자리·같은 순서로 돌아오고 획은 그대로다', () => {
    const { result } = renderHook(() => useInkDocument());
    act(() => result.current.addPhoto(photo('p1')));
    act(() => result.current.addPhoto(photo('p2', { x: 0.2 })));
    act(() => result.current.addStroke(stroke('s1')));
    act(() => result.current.selectPhoto('p1'));
    act(() => result.current.removePhoto('p1'));
    act(() => result.current.undo());
    expect(result.current.photos.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(result.current.strokes).toHaveLength(1);
  });

  it('[정상] 빼고 나서 다른 동작을 했으면 토스트 되돌리기(= 막대 되돌리기)는 그 마지막 동작을 취소하고 사진은 그대로 빠져 있다', () => {
    const { result } = renderHook(() => useInkDocument());
    act(() => result.current.addPhoto(photo('p1')));
    act(() => result.current.removePhoto('p1'));
    act(() => result.current.addStroke(stroke('after')));
    act(() => result.current.undo());
    expect(result.current.strokes).toHaveLength(0);
    expect(result.current.photos).toHaveLength(0);
    act(() => result.current.undo());
    expect(result.current.photos.map((p) => p.id)).toEqual(['p1']);
  });

  it('[정상] 사진을 고르기만 해서는 기록이 늘지 않는다(고르기는 기록 밖)', () => {
    const { result } = renderHook(() => useInkDocument());
    act(() => result.current.addPhoto(photo('p1')));
    act(() => result.current.addPhoto(photo('p2')));
    act(() => result.current.undo());
    act(() => result.current.undo());
    expect(result.current.canUndo).toBe(false);
    act(() => result.current.redo());
    act(() => result.current.redo());
    act(() => result.current.selectPhoto('p1'));
    act(() => result.current.selectPhoto(null));
    act(() => result.current.undo());
    expect(result.current.photos.map((p) => p.id)).toEqual(['p1']);
  });

  it('[정상] 고르기는 겹침 순서를 바꾸지 않아 되돌리기 자리가 어긋나지 않는다', () => {
    const { result } = renderHook(() => useInkDocument());
    act(() => result.current.addPhoto(photo('p1')));
    act(() => result.current.addPhoto(photo('p2')));
    act(() => result.current.selectPhoto('p1'));
    expect(result.current.photos.map((p) => p.id)).toEqual(['p1', 'p2']);
    act(() => result.current.removePhoto('p1'));
    act(() => result.current.undo());
    expect(result.current.photos.map((p) => p.id)).toEqual(['p1', 'p2']);
  });

  it('[정상] 안 바뀐 자리로 놓으면 기록 한 줄이 생기지 않는다', () => {
    const { result } = renderHook(() => useInkDocument());
    act(() => result.current.addPhoto(photo('p1')));
    act(() => result.current.patchPhotoBox('p1', { x: 0.1, y: 0.1, w: 0.5 }));
    act(() => result.current.undo());
    expect(result.current.photos).toHaveLength(0);
    expect(result.current.canUndo).toBe(false);
  });

  it('[정상] 사진 바이트가 20MB 를 넘으면 오래된 기록부터 버려 메모리를 묶는다', () => {
    let state = initialInkDocState;
    for (let i = 0; i < 8; i += 1) {
      state = inkDocReducer(state, {
        type: 'photo-add',
        photo: photo(`p${i}`, { bytes: 3 * 1024 * 1024 }),
      });
    }
    const held = state.undoStack.reduce(
      (sum, e) => sum + (e.k === 'photo-add' ? (e.photo.bytes ?? 0) : 0),
      0
    );
    expect(held).toBeLessThanOrEqual(20 * 1024 * 1024);
    expect(state.photos).toHaveLength(8);
  });
});
