import { describe, expect, test } from 'vitest';

import {
  formatLastAccess,
  formatSchoolGrade,
  studentRowMeta,
} from './student-row-meta';

const now = new Date('2026-12-21T12:00:00');

describe('학생 현황 줄 글(시안 t.thome)', () => {
  test('T-SRM-1 학교·학년을 시안처럼 "숙명여고 고2" 로 붙인다', () => {
    expect(formatSchoolGrade('숙명여고', 'HIGH', 2)).toBe('숙명여고 고2');
    expect(formatSchoolGrade('중동중', 'MIDDLE', 3)).toBe('중동중 중3');
  });

  test('T-SRM-2 값이 없는 칸은 글에서 빠진다(지어내지 않는다)', () => {
    expect(formatSchoolGrade(null, null, null)).toBe('');
    expect(formatLastAccess(null, now)).toBeNull();
    expect(
      studentRowMeta(
        {
          schoolName: null,
          schoolLevel: null,
          currentGrade: null,
          lastActiveAt: null,
        },
        now
      )
    ).toBe('');
  });

  test('T-SRM-3 마지막 접속은 방금·분·시간·어제·일 전으로 적는다', () => {
    expect(formatLastAccess('2026-12-21T11:59:40', now)).toBe('방금');
    expect(formatLastAccess('2026-12-21T11:50:00', now)).toBe('10분 전');
    expect(formatLastAccess('2026-12-21T09:00:00', now)).toBe('3시간 전');
    expect(formatLastAccess('2026-12-20T11:00:00', now)).toBe('어제');
    expect(formatLastAccess('2026-12-19T11:00:00', now)).toBe('2일 전');
  });

  test('T-SRM-4 학교 학년과 접속을 가운뎃점으로 잇는다', () => {
    expect(
      studentRowMeta(
        {
          schoolName: '숙명여고',
          schoolLevel: 'HIGH',
          currentGrade: 2,
          lastActiveAt: '2026-12-21T11:50:00',
        },
        now
      )
    ).toBe('숙명여고 고2 · 접속 10분 전');
  });
});
