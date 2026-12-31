import { PRIVATE, PUBLIC } from '@/shared/constants';

type TodayLink = { type: string; params?: Record<string, unknown> };

const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/** 풀이노트 주소. 서버가 핀을 가리키면 그 판과 핀을 함께 싣는다(열면 그 핀이 펼쳐진다). */
const solutionNoteHref = (
  id: number,
  params: Record<string, unknown>
): string => {
  const base = PRIVATE.DASHBOARD.SOLUTION_NOTE(id);
  const pinId = num(params.pinId);
  if (pinId === null) return base;
  const query = new URLSearchParams();
  const versionNo = num(params.versionNo);
  if (versionNo !== null) query.set('versionNo', String(versionNo));
  query.set('pinId', String(pinId));
  return `${base}?${query.toString()}`;
};

/**
 * 서버가 준 link{type,params} 를 도착 주소로 바꾼다(FDD §18.6: 주소 표는 이 한 곳).
 * 모르는 type 이나 필요한 값이 없으면 null(그 카드·줄은 이동 없이 글로만 그린다).
 * TODO_DONE 은 이동이 아니라 완료 표시라 null 이다.
 */
export const hrefOfTodayLink = (
  link: TodayLink,
  /** 고칠 핀 줄은 쓰기 화면이 아니라 노트 보기에서 그 핀을 펼쳐 준다. */
  options?: { view?: boolean }
): string | null => {
  const p = link.params ?? {};
  switch (link.type) {
    case 'NOTE_VIEW':
    case 'NOTE_WRITE': {
      /* 풀이노트 1장(BLANK_RETRY) 줄은 시작할 수 있는 오답 기록(wrongAnswerId)이 있을 때만 이 줄로 온다. 없으면 서버가 BLANK_RETRY_WAIT 로 줘서 이동이 없다.
       * 풀이노트 1장(BLANK_RETRY) 줄은 풀이노트가 아니라 백지 다시 풀기(day.blank)로 간다.
       * 시안 today.html 은 day.solve, 유저플로우 M41 은 day.blank 로 갈렸고 D-158(PRD FR-60 · AC-60i·k)이 백지를 정했다. */
      const wrongAnswerId = num(p.wrongAnswerId);
      if (
        link.type === 'NOTE_WRITE' &&
        wrongAnswerId !== null &&
        num(p.solutionNoteId) !== null
      ) {
        return PRIVATE.DASHBOARD.STUDENT_REVIEW_BLANK(wrongAnswerId);
      }
      /* 서버가 준 nodeId(단원 노드)로 간다. 노트 보기는 쪽(pageId)까지 열고, 쓰기는 쓰기 화면으로 간다. */
      const nodeId = num(p.nodeId);
      const pageId = num(p.pageId);
      const pinId = num(p.pinId);
      if (nodeId !== null && (link.type === 'NOTE_VIEW' || options?.view)) {
        const query = new URLSearchParams();
        if (pageId !== null) query.set('pageId', String(pageId));
        if (pinId !== null) query.set('pinId', String(pinId));
        const qs = query.toString();
        return `${PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId)}${qs ? `?${qs}` : ''}`;
      }
      if (nodeId !== null && pageId !== null) {
        return link.type === 'NOTE_WRITE'
          ? PRIVATE.DASHBOARD.UNIT_NOTE_WRITE(nodeId, pageId)
          : `${PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId)}?pageId=${pageId}`;
      }
      if (nodeId !== null) return PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId);
      /* 58일 오늘 일차의 개념노트 쓰기(FDD TD4)는 그날 진행일 화면으로 간다. */
      const dayNo = num(p.dayNo);
      if (dayNo !== null) return PRIVATE.DASHBOARD.PROGRAM_DAY(dayNo);
      const solutionId = num(p.solutionNoteId);
      return solutionId !== null ? solutionNoteHref(solutionId, p) : null;
    }
    case 'SOLUTION_VIEW': {
      const id = num(p.solutionNoteId);
      return id !== null ? solutionNoteHref(id, p) : null;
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
