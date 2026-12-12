import { describe, expect, it } from 'vitest';

import { dayTopic } from './program-progress';

const lesson = (title: string | null) => ({
  assignmentKey: 'LESSON:1',
  type: 'LESSON' as const,
  challengeId: null,
  lessonId: 1,
  status: 'TODO' as const,
  title,
});

describe('그날 주제명(시안 p58-path "부정적분의 뜻")', () => {
  it('[FR-81 81i] 서버 일차 이름이 주제면 그대로 쓴다', () => {
    expect(dayTopic({ title: '부정적분의 뜻', assignments: [] })).toBe(
      '부정적분의 뜻'
    );
  });

  it('[FR-81 81i] 일차 이름이 "12일차" 뿐이면 그날 영상 차시 이름을 쓴다', () => {
    expect(
      dayTopic({ title: '12일차', assignments: [lesson('곱의 미분')] })
    ).toBe('곱의 미분');
  });

  it('[FR-81 81i] 주제를 알 수 없으면 지어내지 않고 빈 글자다', () => {
    expect(dayTopic({ title: '12일차', assignments: [lesson(null)] })).toBe('');
    expect(dayTopic(undefined)).toBe('');
  });
});
