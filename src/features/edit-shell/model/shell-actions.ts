import { createContext } from 'react';

/** 편집 셸 안의 창이 다른 창을 열 때 쓴다(예: AI 질문의 "비슷한 개념노트 찾아줘" → 개념노트 창). 셸 밖에서는 null. */
export type EditShellActions = {
  openPanel: (panelId: string) => void;
};

export const EditShellActionsContext = createContext<EditShellActions | null>(
  null
);
