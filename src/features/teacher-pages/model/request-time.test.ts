import { describe, expect, it } from 'vitest';

import { requestMetaLabel, requestTimeLabel } from './request-time';

const NOW = new Date(2026, 11, 15, 21, 0);

describe('1:1 신청 줄의 시각·둘째 줄 (시안 t-requests)', () => {
  it('T-RQT-1 같은 날은 오늘, 하루 전은 어제, 그 앞은 월/일', () => {
    expect(
      requestTimeLabel(new Date(2026, 11, 15, 20, 14).toISOString(), NOW)
    ).toBe('오늘 20:14');
    expect(
      requestTimeLabel(new Date(2026, 11, 14, 21, 40).toISOString(), NOW)
    ).toBe('어제 21:40');
    expect(
      requestTimeLabel(new Date(2026, 11, 3, 9, 5).toISOString(), NOW)
    ).toBe('12/3 09:05');
  });
  it('T-RQT-2 거절: 비었거나 읽을 수 없는 값은 빈 문자열', () => {
    expect(requestTimeLabel('', NOW)).toBe('');
    expect(requestTimeLabel('언젠가', NOW)).toBe('');
  });
  it('T-RQT-3 둘째 줄은 학년·요일, 없으면 희망 시간, 그것도 없으면 요일 미정', () => {
    expect(
      requestMetaLabel({ grade: '고2', days: '화·금', preferredTime: null })
    ).toBe('고2 · 화·금');
    expect(requestMetaLabel({ preferredTime: '주말 오후' })).toBe('주말 오후');
    expect(requestMetaLabel({ preferredTime: null })).toBe('요일 미정');
  });
});
