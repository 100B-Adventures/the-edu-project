import { describe, expect, it } from 'vitest';

import {
  parseHomeReviews,
  parseLessonRequests,
  parseLevelTests,
} from './backend-extras';

describe('백엔드 04408f2 응답 모양(HM9·FL-35·LV13)', () => {
  it('T-ELM-HM9 후기 항목을 읽고 본문 없는 항목·비배열은 버린다', () => {
    const ok = parseHomeReviews([
      {
        id: 1,
        authorLabel: '학부모',
        gradeLabel: '고2',
        body: '좋아요',
        example: true,
      },
      { id: 2, body: '' },
    ]);
    expect(ok).toEqual([
      {
        id: 1,
        authorLabel: '학부모',
        gradeLabel: '고2',
        body: '좋아요',
        example: true,
      },
    ]);
    expect(parseHomeReviews(null)).toEqual([]);
    expect(parseHomeReviews({ error: 404 })).toEqual([]);
  });
  it('T-ELM-FL35 선생님 받은 1:1 신청 목록: 학생 이름·메시지·희망 시간', () => {
    const rows = parseLessonRequests([
      {
        id: 5,
        studentName: '김학생',
        message: '신청해요',
        preferredTime: '평일 저녁',
        status: 'PENDING',
      },
      { id: 6, studentName: '이학생', message: 'x', status: 'PENDING' },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0].studentName).toBe('김학생');
    expect(rows[1].preferredTime).toBeNull();
    expect(parseLessonRequests(undefined)).toEqual([]);
  });
  it('T-ELM-LV13 지난 레벨 테스트 목록 항목', () => {
    const rows = parseLevelTests([
      {
        id: 9,
        takenAt: '2026-11-02T10:00:00',
        status: 'PUBLISHED',
        ready: true,
        resultCode: 'A',
        summary: '요약',
        expectedGrade: 4,
        targetGrade: 2,
      },
      { id: 'bad' },
    ]);
    expect(rows).toEqual([
      {
        id: 9,
        takenAt: '2026-11-02T10:00:00',
        status: 'PUBLISHED',
        ready: true,
        resultCode: 'A',
        summary: '요약',
        expectedGrade: 4,
        targetGrade: 2,
      },
    ]);
  });
});
