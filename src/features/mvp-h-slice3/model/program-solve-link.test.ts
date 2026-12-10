import { describe, expect, it } from 'vitest';

import {
  challengeAssignments,
  continueSolveHref,
  solveHrefOf,
} from './program-progress';
import type { ProgramDay } from './types';

const day = (assignments: ProgramDay['assignments']): ProgramDay =>
  ({
    dayNo: 22,
    title: '22일차',
    status: 'OPEN',
    videoUnlocked: true,
    submitted: false,
    referenceAnchors: [],
    date: null,
    assignments,
    done: false,
  }) as ProgramDay;

const item = (
  key: string,
  type: ProgramDay['assignments'][number]['type'],
  challengeId: number | null,
  status: 'TODO' | 'DONE' = 'TODO'
) => ({ assignmentKey: key, type, challengeId, lessonId: null, status });

describe('대조표 #17·#20~#22 풀이 화면으로 가는 주소', () => {
  it('T-GAP-22a 안 푼 문제를 앞에 세워 그 문제의 풀이 주소를 준다', () => {
    const target = day([
      item('a', 'CHALLENGE', 4049, 'DONE'),
      item('b', 'CHALLENGE', 4052),
      item('c', 'NOTE', null),
    ]);
    expect(challengeAssignments(target).map((row) => row.challengeId)).toEqual([
      4052, 4049,
    ]);
    expect(solveHrefOf(target)).toMatch(/^\/open-challenge\/4052\?from=program&day=\d+$/);
  });

  it('T-GAP-22b 그날 문제 과제가 없으면 null 이라 부르는 쪽이 대체 주소를 쓴다', () => {
    expect(solveHrefOf(day([item('n', 'NOTE', null)]))).toBeNull();
    expect(solveHrefOf(undefined)).toBeNull();
  });
});

describe('FL-28 이어서 풀기는 어느 일차에서도 같은 규칙의 한 곳으로 간다', () => {
  const other = (dayNo: number, assignments: ProgramDay['assignments']) =>
    ({ ...day(assignments), dayNo }) as ProgramDay;

  it('T-FL28a 그날 안 푼 문제가 있으면 그 문제', () => {
    const today = day([item('a', 'CHALLENGE', 4052)]);
    expect(continueSolveHref(today, [])).toMatch(/^\/open-challenge\/4052\?from=program&day=\d+$/);
  });

  it('T-FL28b 그날 문제가 없으면 진행표에서 뒤 일차의 안 푼 문제', () => {
    const today = day([item('n', 'NOTE', null)]);
    const days = [
      other(21, [item('x', 'CHALLENGE', 1)]),
      other(23, [item('y', 'CHALLENGE', 4767)]),
    ];
    expect(continueSolveHref(today, days)).toMatch(/^\/open-challenge\/4767\?from=program&day=23$/);
  });

  it('T-FL28c 안 푼 문제가 어디에도 없으면 푼 문제를 다시 풀기(retry)로 열어 풀이노트 404 를 피한다', () => {
    const today = day([item('a', 'CHALLENGE', 4767, 'DONE')]);
    expect(continueSolveHref(today, [])).toBe('/open-challenge/4767?retry=1');
  });

  it('T-FL28d 문제가 하나도 없으면 문제 목록', () => {
    expect(continueSolveHref(day([item('n', 'NOTE', null)]), [])).toBe('/');
  });
});
