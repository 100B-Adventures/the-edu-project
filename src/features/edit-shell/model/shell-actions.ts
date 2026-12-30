import { createContext } from 'react';

import type { EditViewMode } from '../components/view-mode-switch';

/** 편집 셸 안의 창이 다른 창을 열 때 쓴다(예: AI 질문의 "비슷한 개념노트 찾아줘" → 개념노트 창). 셸 밖에서는 null. */
export type EditShellActions = {
  openPanel: (panelId: string) => void;
  /** 떠 있는 창을 오른쪽 칸에 붙인다(시안 '페이지에 붙이기'). 닫혀 있으면 먼저 연다. */
  dockPanel: (panelId: string) => void;
  /** 열린 창을 닫는다(시안 조건해석 시트의 '문제 풀이로 돌아가기'). */
  closePanel: (panelId: string) => void;
  /** 전체 화면 여부와 켜고 끄기. 머리 줄 단추 하나가 시안처럼 켜기·끄기를 맡는다. */
  /** 지금 보기(시험지형 · 문제 크게 · 반반 · 풀이 크게) */
  view: EditViewMode;
  full: boolean;
  /** 1024~1279 전체 화면 머리가 두 줄인 화면인가. */
  twoRowFull?: boolean;
  setFull: (next: boolean) => void;
  /** 집중 모드(왼쪽 메뉴·머리줄·아래 탭을 치우고 얇은 줄 하나만, paper-shell 부품 2). 종이 화면 공용. */
  focus: boolean;
  setFocus: (next: boolean) => void;
  /** 집중 띠의 시간 자리. 화면의 타이머가 여기에도 같은 값을 쓴다. */
  focusSubSlot?: HTMLElement | null;
};

export const EditShellActionsContext = createContext<EditShellActions | null>(
  null
);
