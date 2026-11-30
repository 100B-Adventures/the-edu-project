import { describe, expect, it } from 'vitest';

import { RAIL_LAUNCHERS, visibleLaunchers } from './rail-config';

const ALL = [
  { id: 'references', label: '참고자료' },
  { id: 'history', label: '예전 풀이', badge: 2 },
  { id: 'explanation', label: '해설', cost: '30 포인트' },
  { id: 'condition', label: '조건해석' },
  { id: 'problem', label: '문제' },
  { id: 'ai-ask', label: 'AI 질문' },
  { id: 'concept-note', label: '개념노트' },
];

const ids = (screen: Parameters<typeof visibleLaunchers>[0]) =>
  visibleLaunchers(screen, ALL).map((panel) => panel.id);

describe('T-FRM-17 도구 줄 런처 표 (visibleLaunchers)', () => {
  it('풀이 화면은 시안 순서로 조건해석·개념노트·해설·AI 질문·예전 풀이·참고자료를 보인다', () => {
    expect(ids('solve')).toEqual([
      'condition',
      'concept-note',
      'explanation',
      'ai-ask',
      'history',
      'references',
    ]);
  });

  it('백지 다시 풀기는 조건해석을 뺀 다섯이다', () => {
    expect(ids('blank')).toEqual([
      'concept-note',
      'explanation',
      'ai-ask',
      'history',
      'references',
    ]);
  });

  it('노트 쓰기는 문제를 포함하고 예전 풀이를 뺀다', () => {
    const list = ids('write');
    expect(list).toContain('problem');
    expect(list).not.toContain('history');
    expect(list).not.toContain('condition');
  });

  it('노트 쓰기에서는 해설 비용 배지가 없고 풀이·백지에서는 있다', () => {
    const cost = (screen: 'solve' | 'blank' | 'write') =>
      visibleLaunchers(screen, ALL).find((p) => p.id === 'explanation')?.cost;
    expect(cost('write')).toBeUndefined();
    expect(cost('solve')).toBe('30 포인트');
    expect(cost('blank')).toBe('30 포인트');
  });

  it('창이 없는 런처는 그리지 않는다(죽은 버튼 0)', () => {
    expect(
      visibleLaunchers('solve', [{ id: 'concept-note', label: '개념노트' }])
    ).toHaveLength(1);
    expect(visibleLaunchers('solve', [])).toEqual([]);
  });

  it('표에 없는 창 id 는 줄에 올라오지 않는다', () => {
    expect(
      visibleLaunchers('solve', [{ id: 'unknown-panel', label: '알 수 없음' }])
    ).toEqual([]);
    expect(Object.keys(RAIL_LAUNCHERS)).toEqual(['solve', 'blank', 'write']);
  });
});
