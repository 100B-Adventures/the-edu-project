import { describe, expect, it } from 'vitest';

import { challengeAssignments, solveHrefOf } from './program-progress';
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
    expect(solveHrefOf(target)).toBe('/open-challenge/4052');
  });

  it('T-GAP-22b 그날 문제 과제가 없으면 null 이라 부르는 쪽이 대체 주소를 쓴다', () => {
    expect(solveHrefOf(day([item('n', 'NOTE', null)]))).toBeNull();
    expect(solveHrefOf(undefined)).toBeNull();
  });
});
