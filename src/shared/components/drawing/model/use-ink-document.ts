import { useCallback, useReducer } from 'react';

import type { InkEntry, Stroke } from '../types';

/** 기록은 최근 100 동작까지(AC-85m). 101번째가 쌓이면 가장 오래된 한 줄이 빠진다. */
export const INK_HISTORY_LIMIT = 100;

export type InkDocState = {
  strokes: Stroke[];
  undoStack: InkEntry[];
  redoStack: InkEntry[];
};

export type InkDocAction =
  | { type: 'add'; stroke: Stroke }
  /** 획을 통째로 지운다(옛 지우개·PDF 패널 호환). */
  | { type: 'erase'; ids: string[] }
  /** 지우개 한 번 문지름이 끝났을 때 최종 획 목록(제스처 트랜잭션 — 순효과가 0이면 기록을 만들지 않는다). */
  | { type: 'commit'; kind: InkEntry['kind']; next: Stroke[] }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'set'; strokes: Stroke[] }
  | { type: 'mapAll'; mapper: (stroke: Stroke) => Stroke }
  | { type: 'clear' };

export const initialInkDocState: InkDocState = {
  strokes: [],
  undoStack: [],
  redoStack: [],
};

const sameList = (a: Stroke[], b: Stroke[]) =>
  a.length === b.length && a.every((stroke, i) => stroke === b[i]);

const pushCapped = (stack: InkEntry[], entry: InkEntry): InkEntry[] => {
  const next = [...stack, entry];
  return next.length > INK_HISTORY_LIMIT
    ? next.slice(next.length - INK_HISTORY_LIMIT)
    : next;
};

const record = (
  state: InkDocState,
  kind: InkEntry['kind'],
  next: Stroke[]
): InkDocState => {
  if (sameList(state.strokes, next)) return state;
  return {
    strokes: next,
    undoStack: pushCapped(state.undoStack, {
      kind,
      before: state.strokes,
      after: next,
    }),
    redoStack: [],
  };
};

export function inkDocReducer(
  state: InkDocState,
  action: InkDocAction
): InkDocState {
  switch (action.type) {
    case 'add':
      return record(state, 'stroke-add', [...state.strokes, action.stroke]);
    case 'erase': {
      const ids = new Set(action.ids);
      if (!state.strokes.some((s) => ids.has(s.id))) return state;
      return record(
        state,
        'erase',
        state.strokes.filter((s) => !ids.has(s.id))
      );
    }
    case 'commit':
      return record(state, action.kind, action.next);
    case 'undo': {
      const entry = state.undoStack[state.undoStack.length - 1];
      if (!entry) return state;
      return {
        strokes: entry.before,
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, entry],
      };
    }
    case 'redo': {
      const entry = state.redoStack[state.redoStack.length - 1];
      if (!entry) return state;
      return {
        strokes: entry.after,
        undoStack: pushCapped(state.undoStack, entry),
        redoStack: state.redoStack.slice(0, -1),
      };
    }
    case 'set':
      return { strokes: action.strokes, undoStack: [], redoStack: [] };
    case 'mapAll': {
      const mapList = (list: Stroke[]) => list.map(action.mapper);
      const mapEntry = (entry: InkEntry): InkEntry => ({
        kind: entry.kind,
        before: mapList(entry.before),
        after: mapList(entry.after),
      });
      return {
        strokes: mapList(state.strokes),
        undoStack: state.undoStack.map(mapEntry),
        redoStack: state.redoStack.map(mapEntry),
      };
    }
    case 'clear':
      return initialInkDocState;
    default:
      return state;
  }
}

/** 획 문서 하나(획 + 되돌리기·다시 하기 기록). 노트 상세·노트 쓰기·풀이 셋이 같은 기록 규칙을 쓴다. */
export function useInkDocument() {
  const [state, dispatch] = useReducer(inkDocReducer, initialInkDocState);

  const addStroke = useCallback(
    (stroke: Stroke) => dispatch({ type: 'add', stroke }),
    []
  );
  const eraseStrokes = useCallback(
    (ids: string[]) => dispatch({ type: 'erase', ids }),
    []
  );
  const commitErase = useCallback(
    (next: Stroke[]) => dispatch({ type: 'commit', kind: 'erase', next }),
    []
  );
  const undo = useCallback(() => dispatch({ type: 'undo' }), []);
  const redo = useCallback(() => dispatch({ type: 'redo' }), []);
  const setStrokes = useCallback(
    (strokes: Stroke[]) => dispatch({ type: 'set', strokes }),
    []
  );
  const mapAllStrokes = useCallback(
    (mapper: (stroke: Stroke) => Stroke) =>
      dispatch({ type: 'mapAll', mapper }),
    []
  );
  const clearStrokes = useCallback(() => dispatch({ type: 'clear' }), []);

  return {
    strokes: state.strokes,
    addStroke,
    eraseStrokes,
    commitErase,
    undo,
    redo,
    canUndo: state.undoStack.length > 0,
    canRedo: state.redoStack.length > 0,
    undoCount: state.undoStack.length,
    setStrokes,
    mapAllStrokes,
    clearStrokes,
  };
}
