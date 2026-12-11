'use client';

import { registerEditSlot } from '../model/edit-slot';

/**
 * 편집 셸 머리줄에 놓는 튜토리얼 자리. 튜토리얼이 꺼져 있거나 학생이 아니면 비어 있어 자리를 차지하지 않는다.
 * 안내 서랍(TutorialGuide)이 이 자리에 작은 표시를 넣는다.
 */
export const TutorialEditSlot = () => (
  <span
    ref={registerEditSlot}
    data-testid="tutorial-edit-slot"
    className="inline-flex shrink-0 empty:hidden"
  />
);
