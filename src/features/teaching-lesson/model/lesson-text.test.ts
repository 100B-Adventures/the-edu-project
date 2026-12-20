import { describe, expect, it } from 'vitest';

import { localizeLessonText } from './lesson-text';

describe('수업 일정 글의 코드 낱말', () => {
  it('LESSON-TEXT-1 요일·방식 코드는 한글로 바뀐다', () => {
    expect(localizeLessonText('MON 19:00')).toBe('월 19:00');
    expect(localizeLessonText('월 19:00 · 60분 · ONLINE')).toBe(
      '월 19:00 · 60분 · 온라인'
    );
    expect(localizeLessonText('OFFLINE')).toBe('오프라인');
  });
  it('LESSON-TEXT-2 사람이 쓴 글과 다른 낱말은 그대로, 값이 없으면 빈 글', () => {
    expect(localizeLessonText('매주 화 목 19:00')).toBe('매주 화 목 19:00');
    expect(localizeLessonText('MONDAY1')).toBe('MONDAY1');
    expect(localizeLessonText(null)).toBe('');
  });
});
