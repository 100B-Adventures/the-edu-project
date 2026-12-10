import { describe, expect, it } from 'vitest';

import { noteWriteSubtitle } from './note-write-panels';

describe('노트 쓰기 제목(FDD §20.4.16 NW12)', () => {
  const nodes = [
    { nodeId: '16', subject: 'MATH_2', displayName: '도함수' },
  ];
  it('T-ELM-NW12 제목 옆에 과목과 단원 이름을 붙인다', () => {
    const label = noteWriteSubtitle(nodes, 16);
    expect(label).toContain('도함수');
    expect(label).toContain(' · ');
  });
  it('T-ELM-NW12 거절: 트리에 없는 단원이면 붙이지 않는다', () => {
    expect(noteWriteSubtitle(nodes, 99)).toBeNull();
  });
});
