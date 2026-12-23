'use client';

import { useCallback, useEffect, useState } from 'react';

import { showBottomToast } from '@/shared/components/ui/bottom-toast';

/** 집중 모드를 기기에 남기는 키. 종이 화면(풀이·백지·노트) 공용이다(시안 v3.1.10 paper-shell 부품 2). */
export const PAPER_FOCUS_KEY = 'odk.paperFocus';

/**
 * 집중: 왼쪽 메뉴·위 머리줄·아래 탭을 치운다(html[data-paper-focus]). 종이 크기·도구·창은 그대로.
 * 집중을 끄는 길은 위 얇은 줄의 '집중 끄기'와 Esc 다.
 * 집중 상태·저장 키·Esc·알림은 이 훅 한 곳에만 둔다(edit-shell 과 노트 화면이 같이 쓴다).
 * enabled=false(선생님 노트 보기처럼 집중 줄을 그리지 않는 곳)는 저장값을 읽지도, 화면 표식을 세우지도 않는다.
 */
export const usePaperFocus = (suspendEsc = false, enabled = true) => {
  // 첫 화면은 서버와 같은 값(꺼짐)으로 그리고, 기기에 남은 값은 붙은 뒤에 읽는다(React #418 방지).
  const [stored, setStored] = useState(false);
  const focus = enabled && stored;
  useEffect(() => {
    if (!enabled) return;
    try {
      setStored(window.localStorage.getItem(PAPER_FOCUS_KEY) === '1');
    } catch {
      /* 저장소 없음 */
    }
  }, [enabled]);
  const setFocus = useCallback(
    (next: boolean) => {
      if (!enabled) return;
      setStored(next);
      try {
        window.localStorage.setItem(PAPER_FOCUS_KEY, next ? '1' : '0');
      } catch {
        /* 저장소 없음 */
      }
      showBottomToast(
        next
          ? '집중: 메뉴를 치웠어요. 위 띠의 집중 끄기로 돌아와요'
          : '메뉴를 다시 보여요',
        { aboveTools: true }
      );
    },
    [enabled]
  );
  useEffect(() => {
    if (!focus) return;
    const root = document.documentElement;
    root.dataset.paperFocus = 'true';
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
