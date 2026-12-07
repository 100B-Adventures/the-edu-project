import { redirect } from 'next/navigation';

import { PRIVATE } from '@/shared/constants/route';

/**
 * /study-note/new 는 예전에 `[id]` 로 풀려 빈 카드만 떴다(QA 6회차 D6-03).
 * 노트 쓰기 화면은 단원·쪽이 정해져야 열리므로, 새 노트는 내 노트(단원 고르기·개념노트 쓰기 + 버튼)에서 시작한다.
 */
export default function NewStudyNotePage() {
  redirect(PRIVATE.DASHBOARD.UNIT_NOTES);
}
