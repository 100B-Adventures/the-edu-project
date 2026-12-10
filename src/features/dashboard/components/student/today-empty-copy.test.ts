import { describe, expect, it } from 'vitest';

import { todayEmptyCopy } from './today-empty-copy';

describe('오늘 빈 상태 문구(FDD §20.4.5 TD8)', () => {
  it('T-ELM-TD8 세 유형이 시안 문구·버튼과 같다', () => {
    expect(todayEmptyCopy('FREE')).toMatchObject({
      body: '이번 주 목표를 하나 정하면 할 일이 생겨요',
      actionLabel: '이번 주 목표 정하기',
      action: 'goal',
    });
    expect(todayEmptyCopy('ONE').body).toBe('수업 뒤에 김쌤이 할 일을 올려요');
    expect(todayEmptyCopy('PAID')).toMatchObject({
      body: '오늘 할 일은 아침 7시에 열려요',
      actionLabel: 'N회독에서 하나 풀기',
    });
  });
  it('T-ELM-TD8 거절: 트랙을 모르면 받는 쪽 문구가 아니라 기본(58일) 문구', () => {
    expect(todayEmptyCopy(undefined).body).toBe('오늘 할 일은 아침 7시에 열려요');
  });
});
