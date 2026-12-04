import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Tailwind 4.0.17 은 이름에 하이픈이 든 컨테이너 변형(@odok-weekwide:)을 못 알아보고 규칙을 통째로 버린다.
 * 그래서 dev 1440 에서 이번 주 시간표가 2단이 되지 않았다(실측 r6). 하이픈 이름은 @min-<이름>: 으로 쓴다.
 */
const FILES = ['week-schedule.tsx', 'week-time-grid.tsx', 'year-schedule.tsx'];
const HYPHEN_NAMED = /(^|[\s'"`])@(?!min-|max-)[a-z0-9]+-[a-z0-9-]+:/;

describe('컨테이너 변형 이름', () => {
  it('T-SCH-CQ1 일정 화면은 하이픈 이름 컨테이너 변형을 @min- 없이 쓰지 않는다', () => {
    for (const file of FILES) {
      const source = readFileSync(join(__dirname, file), 'utf8');
      expect(source, file).not.toMatch(HYPHEN_NAMED);
    }
  });

  it('T-SCH-CQ2 이번 주 2단과 겹침 칸은 @min-odok-weekwide·@min-odok-cell 이다', () => {
    const week = readFileSync(join(__dirname, 'week-schedule.tsx'), 'utf8');
    const grid = readFileSync(join(__dirname, 'week-time-grid.tsx'), 'utf8');
    expect(week).toContain('@min-odok-weekwide:grid-cols-');
    expect(grid).toContain('@min-odok-cell:');
  });
});
