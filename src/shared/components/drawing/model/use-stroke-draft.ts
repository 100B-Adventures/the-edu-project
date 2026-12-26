import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { showBottomToast } from '@/shared/components/ui/bottom-toast';

import type { Stroke } from '../types';
import { loadPageStrokes, savePageStrokes } from './drawing-storage';

const AUTOSAVE_DEBOUNCE_MS = 800;

/** 못 읽은 칸. 같은 화면에서 패드만 다시 만들어져도 그 칸을 덮지 않게 대신 깐 획 id 와 함께 기억한다. */
const unreadSlots = new Map<string, Set<string>>();

type Held = { strokes: Stroke[]; fallback: Set<string>; added: boolean };
/** 묻는 중인 저장본. 패드만 다시 만들어져도 계속 묻는다. */
const heldSlots = new Map<string, Held>();

/** 못 읽은 사이 비우거나 낸 칸: 다음에 읽히면 자동으로 깔지 않고 묻는다. */
const askKey = (persistKey: string) => `stroke-draft-ask:${persistKey}`;
const mustAsk = (persistKey: string) => {
  try {
    return window.localStorage.getItem(askKey(persistKey)) !== null;
  } catch {
    return false;
  }
};
const setAsk = (persistKey: string, ask: boolean) => {
  try {
    if (ask) window.localStorage.setItem(askKey(persistKey), '1');
    else window.localStorage.removeItem(askKey(persistKey));
  } catch {
    // 저장이 막힌 기기에서는 표시 없이 간다.
  }
};

type Options = {
  persistKey?: string;
  resetVersion?: number;
  strokes: Stroke[];
  setStrokes: (strokes: Stroke[]) => void;
  clearStrokes: () => void;
  initialStrokesRef: RefObject<Stroke[] | undefined>;
  /** 밖에서 쥔 문서에 이미 획·기록이 있다. 저장본으로 덮지 않는다. */
  alreadyEdited: boolean;
};

/**
 * 풀이 패드의 기기 초안(획). 저장본을 읽기 전에는 저장하지 않는다.
 * 못 읽으면 그 칸을 그대로 두고, 다시 읽히면 저장본 뒤에 그동안 쓴 획을 붙인다.
 */
export function useStrokeDraft({
  persistKey,
  resetVersion,
  strokes,
  setStrokes,
  clearStrokes,
  initialStrokesRef,
  alreadyEdited,
}: Options) {
  // 마지막 저장 시각(HH:MM). null이면 아직 저장 안 됨.
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [unread, setUnread] = useState(false);
  const restoredRef = useRef(false);
  const unreadRef = useRef(false);
  const generationRef = useRef(0);
  const resetVersionRef = useRef(resetVersion);
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;
  /** 못 읽어 서버 획을 대신 깐 경우 그 획의 id. 학생이 새로 쓴 것과 가른다. */
  const fallbackIdsRef = useRef(new Set<string>());
  /** 읽었지만 학생에게 물어보는 중인 저장본. */
  const heldRef = useRef<Held | null>(null);
  const [asking, setAsking] = useState(false);
  const hold = useCallback(
    (held: Held | null) => {
      heldRef.current = held;
      setAsking(held !== null);
      if (!persistKey) return;
      if (held) heldSlots.set(persistKey, held);
      else heldSlots.delete(persistKey);
    },
    [persistKey]
  );

  const read = useCallback(
    async (isAlive: () => boolean) => {
      if (!persistKey) return false;
      const generation = generationRef.current;
      const stale = () =>
        !isAlive() ||
        restoredRef.current ||
        heldRef.current !== null ||
        generation !== generationRef.current;
      try {
        const saved = await loadPageStrokes(persistKey, 0);
        if (stale()) return true;
        const fallback = fallbackIdsRef.current;
        const current = strokesRef.current;
        const drawn = current.filter((stroke) => !fallback.has(stroke.id));
        const initial = initialStrokesRef.current ?? [];
        unreadRef.current = false;
        unreadSlots.delete(persistKey);
        setUnread(false);
        if (saved.length > 0 && mustAsk(persistKey)) {
          if (current.length === 0 && initial.length > 0) {
            fallbackIdsRef.current = new Set(initial.map(({ id }) => id));
            setStrokes([...initial]);
          }
          hold({
            strokes: saved,
            fallback: fallbackIdsRef.current,
            added: false,
          });
          return true;
        }
        setAsk(persistKey, false);
        restoredRef.current = true;
        if (saved.length > 0) setStrokes([...saved, ...drawn]);
        else if (initial.length > 0 && fallback.size === 0)
          setStrokes([...initial, ...drawn]);
        // 저장본이 비어 있어도 읽기 전에 쓴 획은 지금 저장해야 한다(읽기가 늦거나 실패한 사이).
        else if (drawn.length > 0) setStrokes([...current]);
        return true;
      } catch {
        if (stale()) return true;
        if (!unreadRef.current) {
          unreadRef.current = true;
          setUnread(true);
          const initial = initialStrokesRef.current ?? [];
          if (initial.length > 0) {
            fallbackIdsRef.current = new Set(initial.map(({ id }) => id));
            setStrokes([...initial, ...strokesRef.current]);
          }
        }
        unreadSlots.set(persistKey, fallbackIdsRef.current);
        return false;
      }
    },
    [persistKey, setStrokes, initialStrokesRef, hold]
  );

  useEffect(() => {
    if (!persistKey || restoredRef.current) return;
    const unreadBefore = unreadSlots.get(persistKey);
    const heldBefore = heldSlots.get(persistKey);
    if (alreadyEdited && heldBefore) {
      fallbackIdsRef.current = heldBefore.fallback;
      hold(heldBefore);
      return;
    }
    heldSlots.delete(persistKey);
    if (alreadyEdited) {
      if (!unreadBefore) {
        restoredRef.current = true;
        return;
      }
      fallbackIdsRef.current = unreadBefore;
      unreadRef.current = true;
      setUnread(true);
    } else unreadSlots.delete(persistKey);
    let alive = true;
    void read(() => alive);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistKey, read]);

  useEffect(() => {
    if (Object.is(resetVersionRef.current, resetVersion)) return;
    resetVersionRef.current = resetVersion;
    generationRef.current += 1;
    clearStrokes();
    setSavedAt(null);
    fallbackIdsRef.current = new Set();
    // 못 읽은 초안은 학생이 본 적이 없다. 비우기로 지우지 않고, 다음에 읽히면 묻는다.
    if (unreadRef.current) {
      if (persistKey) setAsk(persistKey, true);
      return;
    }
    const held = heldRef.current;
    if (held) {
      // 묻는 중에 쓰고 낸(비운) 획은 남기지 않는다.
      held.fallback = fallbackIdsRef.current;
      if (held.added && persistKey)
        void savePageStrokes(persistKey, 0, held.strokes);
      held.added = false;
      return;
    }
    restoredRef.current = true;
    if (persistKey) {
      setAsk(persistKey, false);
      void savePageStrokes(persistKey, 0, []);
    }
  }, [clearStrokes, persistKey, resetVersion]);

  // 획 변경 시 디바운스 자동저장. 못 읽은 상태면 저장 대신 다시 읽는다.
  useEffect(() => {
    if (!persistKey) return;
    const timer = window.setTimeout(() => {
      if (unreadRef.current) {
        const drawn = strokes.some(
          (stroke) => !fallbackIdsRef.current.has(stroke.id)
        );
        if (!drawn) return;
        void read(() => true).then((ok) => {
          if (!ok) {
            showBottomToast(
              '이 기기에 임시로 저장하지 못했어요. 저장 단추로 저장해 주세요.',
              { toastId: 'note-draft-save-failed' }
            );
          }
        });
        return;
      }
      const held = heldRef.current;
      if (held) {
        // 묻는 중인 저장본은 덮지 않고, 새로 쓴 획만 뒤에 덧붙여 남긴다.
        const known = new Set([
          ...fallbackIdsRef.current,
          ...held.strokes.map(({ id }) => id),
        ]);
        const drawn = strokes.filter(({ id }) => !known.has(id));
        // 덧붙였던 획을 모두 지웠으면 묻는 저장본만 다시 남긴다.
        if (drawn.length > 0 || held.added)
          void savePageStrokes(persistKey, 0, [...held.strokes, ...drawn]);
        held.added = drawn.length > 0;
        return;
      }
      if (!restoredRef.current) return;
      void savePageStrokes(persistKey, 0, strokes).then(() => {
        setSavedAt(
          new Date().toLocaleTimeString('ko-KR', {
            hour: '2-digit',
            minute: '2-digit',
          })
        );
      });
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [persistKey, strokes, read]);

  const reload = useCallback(() => void read(() => true), [read]);

  const settle = useCallback(
    (next: Stroke[]) => {
      if (!persistKey) return;
      setAsk(persistKey, false);
      hold(null);
      restoredRef.current = true;
      setStrokes(next);
    },
    [persistKey, hold, setStrokes]
  );
  const resume = useCallback(() => {
    const held = heldRef.current?.strokes;
    if (!held) return;
    const ids = new Set(held.map(({ id }) => id));
    settle([...held, ...strokesRef.current.filter(({ id }) => !ids.has(id))]);
  }, [settle]);
  const discard = useCallback(() => {
    settle([...strokesRef.current]);
  }, [settle]);

  return { savedAt, unread, reload, asking, resume, discard };
}
