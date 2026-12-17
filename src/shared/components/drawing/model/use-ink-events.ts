import { useCallback, useEffect, useRef } from 'react';

import {
  type NoteEventScreen,
  trackNoteEvent,
} from '@/shared/lib/analytics/note-events';

/**
 * 한 화면의 필기 측정(AC-85q): 첫 획까지 걸린 시간(note_first_stroke)과 되돌리기·다시 하기(note_undo).
 * 화면을 연 시각은 이 훅이 붙은 때다. 첫 획 이벤트는 화면당 한 번만 낸다.
 */
export function useInkEvents(screen: NoteEventScreen) {
  const openedAt = useRef<number | null>(null);
  const sent = useRef(false);
  useEffect(() => {
    openedAt.current = performance.now();
    sent.current = false;
  }, [screen]);

  const onInputStart = useCallback(
    (input: 'pen' | 'mouse' | 'touch') => {
      if (sent.current) return;
      sent.current = true;
      trackNoteEvent({
        name: 'note_first_stroke',
        screen,
        input,
        ms_from_open: Math.max(
          0,
          Math.round(performance.now() - (openedAt.current ?? 0))
        ),
      });
    },
    [screen]
  );

  const onUndoRedo = useCallback((op: 'undo' | 'redo') => {
    trackNoteEvent({ name: 'note_undo', op, target: 'stroke' });
  }, []);

  return { onInputStart, onUndoRedo };
}

/** Ctrl/Cmd+Z = 되돌리기, Ctrl/Cmd+Shift+Z(또는 Ctrl+Y) = 다시 하기. 글자 입력 칸 안에서는 가로채지 않는다. */
export function useInkShortcuts(
  undo: () => void,
  redo: () => void,
  enabled = true
) {
  const undoRef = useRef(undo);
  undoRef.current = undo;
  const redoRef = useRef(redo);
  redoRef.current = redo;
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable)
        return;
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undoRef.current();
      } else if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault();
        redoRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
