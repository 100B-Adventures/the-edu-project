import { useCallback, useReducer } from 'react';

import { sameBox } from '../lib/photo-geometry';
import type { InkEntry, PhotoBox, PhotoObject, Stroke } from '../types';

/** 기록은 최근 100 동작까지(AC-85m). 101번째가 쌓이면 가장 오래된 한 줄이 빠진다. */
export const INK_HISTORY_LIMIT = 100;
/** 기록 줄이 붙잡고 있는 사진 바이트의 합 상한(FDD §6.2). 넘으면 가장 오래된 줄부터 줄인다. */
export const INK_HISTORY_PHOTO_BYTES = 20 * 1024 * 1024;

export type InkDocState = {
  strokes: Stroke[];
  /** 종이 위 사진 개체. 배열 순서 = 겹침(뒤쪽이 위). */
  photos: PhotoObject[];
  /** 고른 사진 id. 저장하지 않고 기록에도 안 들어간다(AC-85m·85n). */
  selectedId: string | null;
  undoStack: InkEntry[];
  redoStack: InkEntry[];
};

export type InkDocAction =
  | { type: 'add'; stroke: Stroke }
  /** 획을 통째로 지운다(옛 지우개·PDF 패널 호환). */
  | { type: 'erase'; ids: string[] }
  /** 지우개 한 번 문지름이 끝났을 때 최종 획 목록(제스처 트랜잭션 — 순효과가 0이면 기록을 만들지 않는다). */
  | { type: 'commit'; next: Stroke[] }
  | { type: 'photo-add'; photo: PhotoObject }
  /** 끌기·크기·화살표 한 번이 끝났을 때의 자리(누름~뗌 한 줄). 같으면 기록하지 않는다. */
  | { type: 'photo-patch'; id: string; after: PhotoBox }
  | { type: 'photo-remove'; id: string }
  /** 고르기(풀기는 null). 고른 사진은 겹침 맨 위로 올라가며 이것은 기록에 넣지 않는다. */
  | { type: 'photo-select'; id: string | null }
  /** 토스트 "되돌리기": 마지막 기록 줄이 이 사진을 뺀 줄일 때만 그 줄을 되돌린다(그 뒤 다른 동작이 있었으면 건드리지 않는다). */
  | { type: 'photo-restore'; id: string }
  /** 저장된 문서를 불러온다: 획·사진을 바꾸고 기록을 비운다. */
  | { type: 'load'; strokes: Stroke[]; photos: PhotoObject[] }
  /** 사진 목록만 바꾼다(저장본·초안을 불러올 때). 획·기록은 건드리지 않는다. */
  | { type: 'photos-set'; photos: PhotoObject[] }
  /** 사진 개체의 화면 값(보이는 주소·mediaId)만 채운다. 기록에 넣지 않는다. */
  | { type: 'photo-fill'; patch: (photo: PhotoObject) => PhotoObject }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'set'; strokes: Stroke[] }
  | { type: 'mapAll'; mapper: (stroke: Stroke) => Stroke }
  | { type: 'clear' };

export const initialInkDocState: InkDocState = {
  strokes: [],
  photos: [],
  selectedId: null,
  undoStack: [],
  redoStack: [],
};

const entryBytes = (entry: InkEntry) =>
  entry.k === 'photo-add' || entry.k === 'photo-remove'
    ? (entry.photo.bytes ?? 0)
    : 0;

const pushCapped = (stack: InkEntry[], entry: InkEntry): InkEntry[] => {
  let next = [...stack, entry];
  if (next.length > INK_HISTORY_LIMIT)
    next = next.slice(next.length - INK_HISTORY_LIMIT);
  // 사진 바이트가 20MB 를 넘으면 가장 오래된 줄부터 줄인다(방금 쌓은 줄은 남긴다).
  let bytes = next.reduce((sum, e) => sum + entryBytes(e), 0);
  while (bytes > INK_HISTORY_PHOTO_BYTES && next.length > 1) {
    bytes -= entryBytes(next[0]!);
    next = next.slice(1);
  }
  return next;
};

/** 앞 목록과 뒤 목록의 차이만 기록 한 줄로 만든다(FDD §6.1: 전체 스냅숏을 담지 않는다). 차이가 없으면 null. */
const diffEntry = (before: Stroke[], after: Stroke[]): InkEntry | null => {
  const afterIds = new Set(after.map((s) => s.id));
  const beforeIds = new Set(before.map((s) => s.id));
  const removed = before
    .map((stroke, index) => ({ stroke, index }))
    .filter(({ stroke }) => !afterIds.has(stroke.id));
  const added = after
    .map((stroke, index) => ({ stroke, index }))
    .filter(({ stroke }) => !beforeIds.has(stroke.id));
  if (removed.length === 0 && added.length === 0) return null;
  if (removed.length === 0 && added.length === 1) {
    const only = added[0]!;
    if (only.index === after.length - 1 && before.length === after.length - 1)
      return { k: 'stroke-add', stroke: only.stroke };
  }
  return { k: 'erase', removed, added };
};

const insertAt = (
  list: Stroke[],
  items: { stroke: Stroke; index: number }[]
): Stroke[] => {
  const next = [...list];
  [...items]
    .sort((a, b) => a.index - b.index)
    .forEach(({ stroke, index }) => next.splice(index, 0, stroke));
  return next;
};

/** 기록 한 줄을 되돌린 획 목록(사진 줄은 획을 안 바꾼다). */
const revert = (strokes: Stroke[], entry: InkEntry): Stroke[] => {
  if (entry.k.startsWith('photo')) return strokes;
  if (entry.k === 'stroke-add')
    return strokes.filter((s) => s.id !== entry.stroke.id);
  if (entry.k !== 'erase') return strokes;
  const addedIds = new Set(entry.added.map((x) => x.stroke.id));
  return insertAt(
    strokes.filter((s) => !addedIds.has(s.id)),
    entry.removed
  );
};

/** 기록 한 줄을 다시 적용한 획 목록. */
const apply = (strokes: Stroke[], entry: InkEntry): Stroke[] => {
  if (entry.k.startsWith('photo')) return strokes;
  if (entry.k === 'stroke-add') return [...strokes, entry.stroke];
  if (entry.k !== 'erase') return strokes;
  const removedIds = new Set(entry.removed.map((x) => x.stroke.id));
  return insertAt(
    strokes.filter((s) => !removedIds.has(s.id)),
    entry.added
  );
};

const record = (state: InkDocState, next: Stroke[]): InkDocState => {
  const entry = diffEntry(state.strokes, next);
  if (!entry) return state;
  return {
    ...state,
    strokes: next,
    undoStack: pushCapped(state.undoStack, entry),
    redoStack: [],
  };
};

const pushEntry = (state: InkDocState, entry: InkEntry): InkDocState => ({
  ...state,
  undoStack: pushCapped(state.undoStack, entry),
  redoStack: [],
});

const boxOf = ({ x, y, w }: PhotoBox): PhotoBox => ({ x, y, w });

const patchPhoto = (
  photos: PhotoObject[],
  id: string,
  box: PhotoBox
): PhotoObject[] =>
  photos.map((photo) => (photo.id === id ? { ...photo, ...box } : photo));

const insertPhoto = (
  photos: PhotoObject[],
  photo: PhotoObject,
  index: number
): PhotoObject[] => {
  const next = photos.filter((p) => p.id !== photo.id);
  next.splice(Math.min(Math.max(0, index), next.length), 0, photo);
  return next;
};

/** 기록 한 줄을 사진 쪽에 되돌린다(획 줄은 사진을 안 바꾼다). */
const revertPhotos = (
  photos: PhotoObject[],
  entry: InkEntry
): PhotoObject[] => {
  if (entry.k === 'photo-add')
    return photos.filter((p) => p.id !== entry.photo.id);
  if (entry.k === 'photo-patch')
    return patchPhoto(photos, entry.id, entry.before);
  if (entry.k === 'photo-remove')
    return insertPhoto(photos, entry.photo, entry.index);
  return photos;
};

const applyPhotos = (photos: PhotoObject[], entry: InkEntry): PhotoObject[] => {
  if (entry.k === 'photo-add')
    return insertPhoto(photos, entry.photo, entry.index);
  if (entry.k === 'photo-patch')
    return patchPhoto(photos, entry.id, entry.after);
  if (entry.k === 'photo-remove')
    return photos.filter((p) => p.id !== entry.photo.id);
  return photos;
};

/** 고른 사진이 목록에서 사라졌으면 고르기를 푼다. */
const keepSelection = (state: InkDocState): InkDocState =>
  state.selectedId && !state.photos.some((p) => p.id === state.selectedId)
    ? { ...state, selectedId: null }
    : state;

const mapEntryStrokes = (
  entry: InkEntry,
  mapper: (stroke: Stroke) => Stroke
): InkEntry => {
  const mapItems = (items: { stroke: Stroke; index: number }[]) =>
    items.map(({ stroke, index }) => ({ stroke: mapper(stroke), index }));
  if (entry.k === 'stroke-add')
    return { k: 'stroke-add', stroke: mapper(entry.stroke) };
  if (entry.k === 'erase')
    return {
      k: 'erase',
      removed: mapItems(entry.removed),
      added: mapItems(entry.added),
    };
  return entry;
};

export function inkDocReducer(
  state: InkDocState,
  action: InkDocAction
): InkDocState {
  switch (action.type) {
    case 'add':
      return record(state, [...state.strokes, action.stroke]);
    case 'erase': {
      const ids = new Set(action.ids);
      if (!state.strokes.some((s) => ids.has(s.id))) return state;
      return record(
        state,
        state.strokes.filter((s) => !ids.has(s.id))
      );
    }
    case 'commit':
      return record(state, action.next);
    case 'photo-add': {
      if (state.photos.some((p) => p.id === action.photo.id)) return state;
      const index = state.photos.length;
      return {
        ...pushEntry(state, { k: 'photo-add', photo: action.photo, index }),
        photos: [...state.photos, action.photo],
        selectedId: action.photo.id,
      };
    }
    case 'photo-patch': {
      const current = state.photos.find((p) => p.id === action.id);
      if (!current || sameBox(current, action.after)) return state;
      return {
        ...pushEntry(state, {
          k: 'photo-patch',
          id: action.id,
          before: boxOf(current),
          after: boxOf(action.after),
        }),
        photos: patchPhoto(state.photos, action.id, action.after),
      };
    }
    case 'photo-remove': {
      const index = state.photos.findIndex((p) => p.id === action.id);
      if (index < 0) return state;
      const photo = state.photos[index]!;
      return {
        ...pushEntry(state, { k: 'photo-remove', photo, index }),
        photos: state.photos.filter((p) => p.id !== action.id),
        selectedId: null,
      };
    }
    case 'photo-select': {
      if (action.id === state.selectedId) return state;
      if (action.id === null) return { ...state, selectedId: null };
      const picked = state.photos.find((p) => p.id === action.id);
      if (!picked) return state;
      // 고른 사진은 겹침 맨 위로 올라간다(마지막에 고른 사진이 위, 기록에는 넣지 않는다).
      return {
        ...state,
        photos: [...state.photos.filter((p) => p.id !== action.id), picked],
        selectedId: action.id,
      };
    }
    case 'photo-restore': {
      const entry = state.undoStack[state.undoStack.length - 1];
      if (!entry || entry.k !== 'photo-remove' || entry.photo.id !== action.id)
        return state;
      return inkDocReducer(state, { type: 'undo' });
    }
    case 'photos-set':
      return { ...state, photos: action.photos, selectedId: null };
    case 'photo-fill':
      return { ...state, photos: state.photos.map(action.patch) };
    case 'load':
      return {
        ...initialInkDocState,
        strokes: action.strokes,
        photos: action.photos,
      };
    case 'undo': {
      const entry = state.undoStack[state.undoStack.length - 1];
      if (!entry) return state;
      return keepSelection({
        ...state,
        strokes: revert(state.strokes, entry),
        photos: revertPhotos(state.photos, entry),
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, entry],
      });
    }
    case 'redo': {
      const entry = state.redoStack[state.redoStack.length - 1];
      if (!entry) return state;
      return keepSelection({
        ...state,
        strokes: apply(state.strokes, entry),
        photos: applyPhotos(state.photos, entry),
        undoStack: pushCapped(state.undoStack, entry),
        redoStack: state.redoStack.slice(0, -1),
      });
    }
    case 'set':
      return {
        ...state,
        strokes: action.strokes,
        undoStack: [],
        redoStack: [],
      };
    case 'mapAll':
      return {
        ...state,
        strokes: state.strokes.map(action.mapper),
        undoStack: state.undoStack.map((e) =>
          mapEntryStrokes(e, action.mapper)
        ),
        redoStack: state.redoStack.map((e) =>
          mapEntryStrokes(e, action.mapper)
        ),
      };
    case 'clear':
      return initialInkDocState;
    default:
      return state;
  }
}

/** 획·사진 문서 하나(획 + 사진 개체 + 되돌리기·다시 하기 기록). 노트 상세·노트 쓰기·풀이 셋이 같은 기록 규칙을 쓴다. */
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
    (next: Stroke[]) => dispatch({ type: 'commit', next }),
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
  const addPhoto = useCallback(
    (photo: PhotoObject) => dispatch({ type: 'photo-add', photo }),
    []
  );
  const patchPhotoBox = useCallback(
    (id: string, after: PhotoBox) =>
      dispatch({ type: 'photo-patch', id, after }),
    []
  );
  const removePhoto = useCallback(
    (id: string) => dispatch({ type: 'photo-remove', id }),
    []
  );
  const selectPhoto = useCallback(
    (id: string | null) => dispatch({ type: 'photo-select', id }),
    []
  );
  const restorePhoto = useCallback(
    (id: string) => dispatch({ type: 'photo-restore', id }),
    []
  );
  const loadDocument = useCallback(
    (strokes: Stroke[], photos: PhotoObject[]) =>
      dispatch({ type: 'load', strokes, photos }),
    []
  );
  const setPhotos = useCallback(
    (photos: PhotoObject[]) => dispatch({ type: 'photos-set', photos }),
    []
  );
  const fillPhotos = useCallback(
    (patch: (photo: PhotoObject) => PhotoObject) =>
      dispatch({ type: 'photo-fill', patch }),
    []
  );

  return {
    strokes: state.strokes,
    photos: state.photos,
    selectedPhotoId: state.selectedId,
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
    addPhoto,
    patchPhotoBox,
    removePhoto,
    selectPhoto,
    restorePhoto,
    loadDocument,
    setPhotos,
    fillPhotos,
  };
}
