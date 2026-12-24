'use client';

import { useEffect, useRef, useState } from 'react';

import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from '@/features/unit-note/lib/note-draft-store';

import {
  type SavedHandwriting,
  parseSavedHandwriting,
} from './saved-handwriting';

const readDraft = async (key: string) => {
  const raw = await loadNoteDraft(key);
  const parsed = parseSavedHandwriting(raw);
  const filled =
    parsed &&
    (parsed.text.trim() ||
      parsed.strokes.length > 0 ||
      parsed.title?.trim() ||
      parsed.photo);
  return raw && filled ? { raw, parsed } : null;
};

/**
 * 이 기기의 노트 초안(시안 E-NWR-5 "이어 쓰기"). 학생이 아직 '이어 쓰기'나 '지우기'를 고르지 않은 초안은 지우지도 덮지도 않는다:
 * 그동안 새로 쓰는 것은 옆 칸(`:next`)에 남기고, 앞 초안이 없어진 다음 진입에서 그 칸을 안내로 올린다.
 */
export const useNoteDraft = (draftKey: string) => {
  const nextKey = `${draftKey}:next`;
  const [pending, setPending] = useState<SavedHandwriting | null>(null);
  /** 초안이 있는지 다 읽기 전에는 있는 것으로 친다. */
  const [checked, setChecked] = useState(false);
  const wroteNext = useRef(false);

  useEffect(() => {
    let alive = true;
    setChecked(false);
    void (async () => {
      let found = await readDraft(draftKey);
      if (!found) {
        found = await readDraft(nextKey);
        if (found) {
          await saveNoteDraft(draftKey, found.raw);
          await clearNoteDraft(nextKey);
        }
      }
      if (!alive) return;
      if (found) setPending(found.parsed);
      setChecked(true);
    })();
    return () => {
      alive = false;
    };
  }, [draftKey, nextKey]);

  const unconfirmed = !checked || pending !== null;
  return {
    pending,
    checked,
    /** 안내에 답했다(이어 쓰기 성공). */
    resolve: () => {
      // 옆 칸은 화면이 지난 초안으로 바뀌어 저장본에 안 담긴다. 지우지 않고 다음 진입에 올린다.
      wroteNext.current = false;
      setPending(null);
    },
    /** 학생이 '지우기'를 눌렀다. */
    discard: () => {
      void clearNoteDraft(draftKey);
      setPending(null);
    },
    write: (raw: string) => {
      if (!unconfirmed) return saveNoteDraft(draftKey, raw);
      wroteNext.current = true;
      return saveNoteDraft(nextKey, raw);
    },
    /** 서버에 저장한 뒤. 답을 받지 않은 앞 초안은 남긴다. */
    clearSaved: () => {
      if (wroteNext.current) void clearNoteDraft(nextKey);
      if (!unconfirmed) void clearNoteDraft(draftKey);
    },
  };
};
