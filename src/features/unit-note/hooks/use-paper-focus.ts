'use client';

import { useCallback, useEffect, useState } from 'react';

import { showBottomToast } from '@/shared/components/ui/bottom-toast';

/** 집중 모드를 기기에 남기는 키. 종이 화면(풀이·백지·노트) 공용이다(시안 v3.1.10 paper-shell 부품 2, W4 의 edit-shell 과 같은 키). */
export const PAPER_FOCUS_KEY = 'odk.paperFocus';

/**
 * 집중: 왼쪽 메뉴·위 머리줄·아래 탭을 치운다(html[data-paper-focus]). 종이 크기·도구·창은 그대로.
 * 집중을 끄는 길은 위 얇은 줄의 '집중 끄기'와 Esc 다.
 */
export const usePaperFocus = (suspendEsc = false) => {
  const [focus, setFocusState] = useState(false);
  useEffect(() => {
    try {
      setFocusState(window.localStorage.getItem(PAPER_FOCUS_KEY) === '1');
    } catch {
      /* 저장소 없음 */
    }
  }, []);
  const setFocus = useCallback((next: boolean) => {
    setFocusState(next);
    try {
      window.localStorage.setItem(PAPER_FOCUS_KEY, next ? '1' : '0');
    } catch {
      /* 저장소 없음 */
    }
    showBottomToast(
      next
        ? '집중: 메뉴를 치웠어요. 위 띠의 집중 끄기로 돌아와요'
        : '메뉴를 다시 보여요'
    );
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (focus) root.dataset.paperFocus = 'true';
    else delete root.dataset.paperFocus;
    return () => {
      delete root.dataset.paperFocus;
    };
  }, [focus]);
  useEffect(() => {
    if (!focus || suspendEsc) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFocus(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focus, suspendEsc, setFocus]);
  return { focus, setFocus };
};
