import { describe, expect, test } from 'vitest';

import {
  formatLastAccess,
  formatSchoolGrade,
  studentRowBadge,
  studentRowMeta,
  studentRowStatus,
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

  test('T-SRM-5 이름 옆 배지: 58일 학생은 N일차, 아니면 1:1·무료', () => {
    expect(studentRowBadge({ programDayNo: 22, studentName: '김민서' })).toBe(
      '22일차'
    );
    expect(studentRowBadge({ programDayNo: null, studentName: '최서준' })).toBe(
      '1:1'
    );
    expect(studentRowBadge({ programDayNo: null, studentName: null })).toBe(
      '무료'
    );
  });

  test('T-SRM-6 상태 글: 오늘 제출·과제 미제출·N일 쉼, 모르면 null', () => {
    expect(
      studentRowStatus({ programDayNo: 22, submittedToday: true }, now)
    ).toBe('오늘 제출 완료');
    // 58일 학생이 아니면 제출 글을 붙이지 않는다.
    expect(studentRowStatus({ submittedToday: true }, now)).toBeNull();
    expect(studentRowStatus({ submittedToday: false }, now)).toBeNull();
    expect(
      studentRowStatus({ programDayNo: 22, submittedToday: false }, now)
    ).toBe('과제 미제출');
    expect(
      studentRowStatus(
        { programDayNo: null, lastActiveAt: '2026-12-18T11:00:00' },
        now
      )
    ).toBe('3일 쉼');
    expect(studentRowStatus({}, now)).toBeNull();
  });
});
