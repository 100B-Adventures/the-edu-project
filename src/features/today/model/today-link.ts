import { PRIVATE, PUBLIC } from '@/shared/constants';

type TodayLink = { type: string; params?: Record<string, unknown> };

const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/**
 * 서버가 준 link{type,params} 를 도착 주소로 바꾼다(FDD §18.6: 주소 표는 이 한 곳).
 * 모르는 type 이나 필요한 값이 없으면 null(그 카드·줄은 이동 없이 글로만 그린다).
 * TODO_DONE 은 이동이 아니라 완료 표시라 null 이다.
 */
export const hrefOfTodayLink = (link: TodayLink): string | null => {
  const p = link.params ?? {};
  switch (link.type) {
    case 'NOTE_VIEW':
    case 'NOTE_WRITE': {
      const id = num(p.unitNoteId);
      if (id !== null) return PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(id);
      const solutionId = num(p.solutionNoteId);
      return solutionId !== null
        ? PRIVATE.DASHBOARD.SOLUTION_NOTE(solutionId)
        : null;
    }
    case 'SOLUTION_VIEW': {
      const id = num(p.solutionNoteId);
      return id !== null ? PRIVATE.DASHBOARD.SOLUTION_NOTE(id) : null;
    }
    case 'ROOM_NOTE': {
      const id = num(p.roomId);
      return id !== null ? PRIVATE.ROOM.DETAIL(id) : null;
    }
    case 'REVIEW':
      return PRIVATE.DASHBOARD.STUDENT_REVIEW;
    case 'CHALLENGE': {
      const id = num(p.challengeId);
      return id !== null ? PUBLIC.OPEN_CHALLENGE.DETAIL(id) : null;
    }
    default:
      return null;
  }
};
