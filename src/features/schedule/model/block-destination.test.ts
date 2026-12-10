import { describe, expect, it } from 'vitest';

import { blockDestination } from './block-destination';

const b = (kind: never, track = 'SELF', treeNodeId: number | null = null) =>
  ({ kind, track, treeNodeId }) as never;

describe('이번 주 칸 블록 이동(FDD §20.4.8 TD9, 3.1.9 today.html:173)', () => {
  it('T-ELM-TD9 종류별 목적지', () => {
    expect(blockDestination(b('CONCEPT_NOTE' as never, 'TEACHER', 31))).toBe(
      '/dashboard/student/unit-notes/31/write'
    );
    expect(blockDestination(b('CONCEPT_NOTE' as never))).toBe(
      '/dashboard/student/unit-notes'
    );
    expect(blockDestination(b('N_READ' as never))).toBe(
      '/dashboard/student/review'
    );
    expect(blockDestination(b('BLANK' as never))).toBe(
      '/dashboard/student/review'
    );
    expect(blockDestination(b('SOLUTION_NOTE' as never))).toBe(
      '/dashboard/student'
    );
  });
  it('T-ELM-TD9 거절: 학원 블록과 기타 종류는 이동 없음', () => {
    expect(blockDestination(b('N_READ' as never, 'ACADEMY'))).toBeNull();
    expect(blockDestination(b('ETC' as never))).toBeNull();
    expect(blockDestination(b(null as never))).toBeNull();
  });
});
