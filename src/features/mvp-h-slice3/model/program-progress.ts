import { PUBLIC } from '@/shared/constants';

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
    ? PUBLIC.OPEN_CHALLENGE.DETAIL(first.challengeId)
    : null;
};
