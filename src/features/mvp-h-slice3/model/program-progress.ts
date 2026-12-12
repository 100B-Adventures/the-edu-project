import { PRIVATE, PUBLIC } from '@/shared/constants';

import type { Program, ProgramAssignment, ProgramDay } from './types';

/** 길의 한 칸 상태. fill = 쿠폰으로 메운 날(couponUsed). */
export type ProgramNodeState = 'done' | 'fill' | 'today' | 'miss' | 'future';

export const PROGRAM_TOTAL_DAYS = 58;
export const DAYS_PER_WEEK = 7;

export const isDayDone = (day: ProgramDay) =>
  day.done || day.status === 'COMPLETED' || day.status === 'SUBMITTED';

export const nodeState = (
  day: ProgramDay,
  currentDay: number
): ProgramNodeState => {
  if (day.couponUsed) return 'fill';
  if (isDayDone(day)) return 'done';
  if (day.status === 'MISSED') return 'miss';
  if (currentDay > 0 && day.dayNo === currentDay) return 'today';
  return 'future';
};

/** 완료 일수 ÷ 58 (진행 일수가 아니라 끝낸 날 수, T-FRM-18). */
export const ringPercent = (days: ProgramDay[], total = PROGRAM_TOTAL_DAYS) =>
  total > 0 ? Math.round((days.filter(isDayDone).length / total) * 100) : 0;

export const groupWeeks = (days: ProgramDay[]): ProgramDay[][] => {
  const weeks: ProgramDay[][] = [];
  for (let i = 0; i < days.length; i += DAYS_PER_WEEK) {
    weeks.push(days.slice(i, i + DAYS_PER_WEEK));
  }
  return weeks;
};

/** 'YYYY-MM-DD' → 'M/D'. 날짜가 없거나 이상하면 빈 문자열. */
export const formatMonthDay = (date: string | null | undefined) => {
  const match = /^\d{4}-(\d{2})-(\d{2})/.exec(date ?? '');
  return match ? `${Number(match[1])}/${Number(match[2])}` : '';
};

export type AssignmentCount = { done: number; total: number };

/** 그날 과제 종류별 완료/전체. 그 종류가 없으면 null(줄을 그리지 않는다). */
export const countAssignments = (
  day: ProgramDay | undefined,
  type: 'NOTE' | 'CHALLENGE'
): AssignmentCount | null => {
  const items = day?.assignments.filter((item) => item.type === type) ?? [];
  if (items.length === 0) return null;
  return {
    done: items.filter((item) => item.status === 'DONE').length,
    total: items.length,
  };
};

/** 백지 다시 풀기 현황. target 이 0 이거나 응답에 없으면 null(줄 없음, T-FRM-19). */
export const blankRetryCount = (
  day: ProgramDay | undefined
): AssignmentCount | null => {
  const retry = day?.blankRetry;
  if (!retry || retry.target <= 0) return null;
  return { done: retry.done, total: retry.target };
};

/** FDD PP1: 백지 다시 풀기 링크. 다음 문제가 있으면 그 백지 화면, 없으면 N회독. */
export const blankRetryHref = (day: ProgramDay | undefined | null): string => {
  const id = day?.blankRetry?.nextWrongAnswerId;
  return id != null
    ? PRIVATE.DASHBOARD.STUDENT_REVIEW_BLANK(id)
    : PRIVATE.DASHBOARD.STUDENT_REVIEW;
};

/** FDD PP2: 날 카드 할 일 줄의 목적지. 노트=그 단원 노트(없으면 내 노트), 문제=풀이, 영상·기록=그날 화면. */
export const dayItemHref = (
  day: ProgramDay,
  type: ProgramDay['assignments'][number]['type']
): string => {
  const dayHref = PRIVATE.DASHBOARD.PROGRAM_DAY(day.dayNo);
  if (type === 'NOTE')
    return day.conceptNodeId != null
      ? PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(day.conceptNodeId)
      : PRIVATE.DASHBOARD.UNIT_NOTES;
  if (type === 'CHALLENGE')
    return (
      solveHrefOf(day) ??
      (day.practiceFirstChallengeId != null
        ? programSolveHref(day.practiceFirstChallengeId, day.dayNo)
        : dayHref)
    );
  return dayHref;
};

export const programHeadline = (program: Program | null) => {
  if (!program || program.currentDay === 0)
    return { lead: '58일 진행', em: '시작 전' };
  return {
    lead: '58일 진행',
    em: `${program.elapsedDays ?? program.currentDay}일째`,
  };
};

/** 그날 풀어야 할 문제(CHALLENGE 과제) 중 아직 안 푼 것을 앞에 세운다. 시안 day.solve 로 가는 길의 원천. */
export const challengeAssignments = (
  day: ProgramDay | undefined | null
): ProgramAssignment[] =>
  (day?.assignments ?? [])
    .filter((item) => item.type === 'CHALLENGE' && item.challengeId !== null)
    .sort((a, b) => Number(a.status === 'DONE') - Number(b.status === 'DONE'));

/** 풀이 화면(day.solve)으로 가는 주소. 그날 문제가 없으면 null — 부르는 쪽이 대체 주소를 정한다. */
export const solveHrefOf = (
  day: ProgramDay | undefined | null
): string | null => {
  const first = challengeAssignments(day)[0];
  return first?.challengeId != null
    ? programSolveHref(first.challengeId, day?.dayNo)
    : null;
};

/** FDD SV2: 58일에서 풀이 화면으로 올 때 출처(?from=program&day=N)를 싣는다. 풀이 머리에 "58일 N일차"로 보인다. */
export const programSolveHref = (
  challengeId: string | number,
  dayNo?: number
): string =>
  dayNo
    ? `${PUBLIC.OPEN_CHALLENGE.DETAIL(challengeId)}?from=program&day=${dayNo}`
    : PUBLIC.OPEN_CHALLENGE.DETAIL(challengeId);

/**
 * 시안 p58.day 완료 창 '이어서 풀기'(data-go=day.solve): 어느 일차에서 눌러도 같은 규칙으로 풀이 화면 한 곳으로 간다.
 * 1) 그날 아직 안 푼 문제 2) 진행표에서 아직 안 푼 문제(그날부터 뒤로, 없으면 앞으로) 3) 다 풀었으면 그날 첫 문제 다시 풀기(retry)
 * 4) 문제가 하나도 없으면 문제 목록. 푼 문제를 그냥 열면 풀이노트로 보내져 해설 404 가 나던 경로를 피한다.
 */
export const continueSolveHref = (
  day: ProgramDay | undefined | null,
  days: ProgramDay[] = []
): string => {
  const open = (candidate: ProgramDay | undefined | null) =>
    challengeAssignments(candidate).find((item) => item.status !== 'DONE');
  const own = open(day);
  if (own?.challengeId != null)
    return programSolveHref(own.challengeId, day?.dayNo);
  const from = day?.dayNo ?? 0;
  const ordered = [...days].sort((a, b) => a.dayNo - b.dayNo);
  const later = ordered.filter((item) => item.dayNo > from);
  const earlier = ordered.filter((item) => item.dayNo < from);
  for (const candidate of [...later, ...earlier]) {
    const found = open(candidate);
    if (found?.challengeId != null)
      return programSolveHref(found.challengeId, candidate.dayNo);
  }
  const done = challengeAssignments(day)[0];
  if (done?.challengeId != null)
    return PUBLIC.OPEN_CHALLENGE.RETRY(done.challengeId);
  return PUBLIC.OPEN_CHALLENGE.LIST;
};

/**
 * 그날 주제명(시안 "부정적분의 뜻"). 서버 일차 이름이 "12일차" 뿐이면 그날 영상 차시 이름을 쓰고, 둘 다 없으면 빈 글자다.
 * 없는 이름을 지어내지 않는다.
 */
export const dayTopic = (
  day: Pick<ProgramDay, 'title' | 'assignments'> | null | undefined
): string => {
  const title = day?.title?.trim() ?? '';
  if (title && !/^\d+\s*일차$/.test(title)) return title;
  const lesson = day?.assignments?.find(
    (item) => item.type === 'LESSON' && item.title?.trim()
  );
  return lesson?.title?.trim() ?? '';
};
