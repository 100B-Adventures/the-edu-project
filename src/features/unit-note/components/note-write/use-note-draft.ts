'use client';

import { useEffect, useRef, useState } from 'react';

import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from '@/features/unit-note/lib/note-draft-store';
import { dismissNoteConflictNotice } from '@/features/unit-note/model/note-version-conflict';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';

import {
  type SavedHandwriting,
  parseSavedHandwriting,
} from './saved-handwriting';

const filled = (saved: SavedHandwriting) =>
  Boolean(
    saved.text.trim() ||
      saved.strokes.length ||
      saved.title?.trim() ||
      saved.photo ||
      saved.photos?.length
  );

/**
 * 이 기기의 노트 초안(시안 E-NWR-5 "이어 쓰기"). 노트마다 한 칸이다.
 * 답하지 않은 초안이 있는 동안(`locked`)은 화면이 입력과 저장을 잠그고 여기서도 쓰지 않아, 그 칸을 덮을 두 번째 글이 생기지 않는다.
 */
export const useNoteDraft = (draftKey: string) => {
  const [pending, setPending] = useState<SavedHandwriting | null>(null);
  /** 초안이 있는지 다 읽기 전에는 있는 것으로 친다. */
  const [checked, setChecked] = useState(false);
  /** 이어 쓰기를 눌렀는데 사진을 되살리지 못했다. */
  const [failed, setFailed] = useState(false);
  /** 못 읽은 칸은 무엇이 있는지 모르므로 덮지도 지우지도 않는다. */
  const unreadable = useRef(false);
  /** 이 기기에 초안을 남길 수 없다(저장소가 안 열리거나 쓰기 실패). */
  const [unavailable, setUnavailable] = useState(false);
  /** 비운 뒤에 늦게 끝난 쓰기가 옛 초안을 되살리지 않게 한다. */
  const generation = useRef(0);
  /** 종이가 보고 있는 서버 판 번호. 초안에 함께 남긴다. */
  const base = useRef(0);
  /** 다음 저장에 보낼 판 번호. 409 뒤에는 `base` 보다 앞선다. */
  const send = useRef(0);
  const locked = !checked || pending !== null;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  /** 화면을 떠난 뒤에 끝난 저장이 이 화면의 안내를 남기지 않게 본다. */
  const onScreen = useRef(true);
  useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    unreadable.current = false;
    setChecked(false);
    setPending(null);
    setFailed(false);
    setUnavailable(false);
    void loadNoteDraft(draftKey, () => {
      // 지난 노트의 늦은 실패는 지금 노트의 상태를 바꾸지 않는다.
      if (!alive) return;
      unreadable.current = true;
      setUnavailable(true);
      showBottomToast('이 기기에 남긴 초안을 읽지 못했어요.');
    }).then((raw) => {
      if (!alive) return;
      const saved = parseSavedHandwriting(raw);
      if (saved && filled(saved)) setPending(saved);
      setChecked(true);
    });
    return () => {
      alive = false;
      dismissNoteConflictNotice();
    };
  }, [draftKey]);

  const clear = () => {
    generation.current += 1;
    if (unreadable.current) return;
    void Promise.resolve(clearNoteDraft(draftKey)).then((ok) => {
      if (ok === false)
        showBottomToast(
          '이 기기의 초안을 지우지 못했어요. 다음에 다시 보일 수 있어요.'
        );
    });
  };

  return {
    onScreen,
    base,
    send,
    /** 판을 읽었거나 저장이 성공해 두 번호가 같아진다. */
    sync: (versionNo: number) => {
      base.current = versionNo;
      send.current = versionNo;
    },
    pending,
    checked,
    locked,
    failed,
    unavailable,
    /** 이어 쓰기 성공. */
    resolve: (saved?: { base?: number }) => {
      // 이어 쓴 화면이 보는 것은 초안의 판이다. 저장하기 전에는 다시 열 때 또 묻는다.
      if (saved?.base !== undefined) base.current = saved.base;
      setPending(null);
      setFailed(false);
    },
    fail: () => setFailed(true),
    /** 학생이 '지우기'를 눌렀다. */
    discard: () => {
      clear();
      setPending(null);
      setFailed(false);
    },
    write: async (build: () => Promise<string>) => {
      if (lockedRef.current) return;
      if (unreadable.current) throw new Error('draft unreadable');
      const started = generation.current;
      const raw = await build();
      if (started !== generation.current) return;
      try {
        await saveNoteDraft(draftKey, raw);
        setUnavailable(false);
      } catch (error) {
        setUnavailable(true);
        throw error;
      }
    },
    /** 서버에 저장한 뒤. */
    clearSaved: () => {
      if (!lockedRef.current) clear();
    },
  };
};
