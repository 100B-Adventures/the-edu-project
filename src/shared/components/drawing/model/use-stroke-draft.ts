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

  const read = useCallback(
    async (isAlive: () => boolean) => {
      if (!persistKey) return false;
      const generation = generationRef.current;
      const stale = () =>
        !isAlive() ||
        restoredRef.current ||
        generation !== generationRef.current;
      try {
        const saved = await loadPageStrokes(persistKey, 0);
        if (stale()) return true;
        const fallback = fallbackIdsRef.current;
        const current = strokesRef.current;
        const drawn = current.filter((stroke) => !fallback.has(stroke.id));
        const initial = initialStrokesRef.current ?? [];
        const wasUnread = unreadRef.current;
        restoredRef.current = true;
        unreadRef.current = false;
        setUnread(false);
        if (saved.length > 0) setStrokes([...saved, ...drawn]);
        else if (initial.length > 0 && fallback.size === 0)
          setStrokes([...initial, ...drawn]);
        // 저장본이 비어 있어도 못 읽은 동안 쓴 획은 지금 저장해야 한다.
        else if (wasUnread && drawn.length > 0) setStrokes([...current]);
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
        return false;
      }
    },
    [persistKey, setStrokes, initialStrokesRef]
  );

  useEffect(() => {
    if (!persistKey || restoredRef.current) return;
    if (alreadyEdited) {
      restoredRef.current = true;
      return;
    }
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
    // 못 읽은 초안은 학생이 본 적이 없다. 비우기로 지우지 않는다.
    if (unreadRef.current) return;
    restoredRef.current = true;
    if (persistKey) void savePageStrokes(persistKey, 0, []);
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

  return { savedAt, unread, reload };
}
