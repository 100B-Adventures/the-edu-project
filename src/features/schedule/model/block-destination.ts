import { PRIVATE } from '@/shared/constants';

type BlockLike = {
  track: 'TEACHER' | 'ACADEMY' | 'SELF';
  kind: 'CONCEPT_NOTE' | 'SOLUTION_NOTE' | 'BLANK' | 'N_READ' | 'ETC' | null;
  treeNodeId: number | null;
};

/**
 * FDD TD9(3.1.9 today.html:173 data-go): 내 학습의 이번 주 칸 블록을 누르면 종류별로 이동한다.
 * 개념노트 → 노트 쓰기(단원이 있으면 그 단원), 풀이 → 풀이 목록, 백지·N회독 → N회독, 학원·인강·기타 → 이동 없음(null).
 * plan 탭(시안 plan.html:79)은 이동 없이 편집만 하므로 이 함수를 쓰지 않는다.
 */
export const blockDestination = (block: BlockLike): string | null => {
  if (block.track === 'ACADEMY') return null;
  switch (block.kind) {
    case 'CONCEPT_NOTE':
      return block.treeNodeId !== null
        ? `${PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(block.treeNodeId)}/write`
        : PRIVATE.DASHBOARD.UNIT_NOTES;
    case 'SOLUTION_NOTE':
      return PRIVATE.DASHBOARD.STUDENT;
    case 'BLANK':
    case 'N_READ':
      return PRIVATE.DASHBOARD.STUDENT_REVIEW;
    default:
      return null;
  }
};
