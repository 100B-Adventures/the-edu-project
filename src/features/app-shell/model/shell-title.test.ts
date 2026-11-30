import { describe, expect, test } from 'vitest';

import { shellTitleForPath } from './shell-title';

const STUDENT_CASES: Array<[string, string]> = [
  ['/dashboard/student', '내 학습'],
  ['/open-challenge/4008', '문제 풀이'],
  ['/open-challenge/4012/result', '문제 풀이'],
  ['/library', '내 서재'],
  ['/library/3/chapters/1', '내 서재'],
  ['/checkout', '결제'],
  ['/pay-done', '결제 완료'],
  ['/level', '58일 레벨 테스트'],
  ['/dashboard/student/program', '58일 진행'],
  ['/dashboard/student/program/days/1', '58일 진행'],
  ['/dashboard/student/results', '내 성과'],
  ['/dashboard/student/review', 'N회독'],
  ['/dashboard/student/review/blank/5473', 'N회독'],
  ['/dashboard/student/solution-notes/11', '풀이노트'],
  ['/dashboard/student/unit-notes', '내 노트'],
  ['/dashboard/student/unit-notes/16', '내 노트'],
  ['/dashboard/student/unit-notes/16/write', '내 노트'],
  ['/community/notes/7', '커뮤니티'],
  ['/declarations/new', '자기선언'],
  ['/mypage', '마이페이지'],
  ['/study-rooms/759/homework', '교무실'],
  ['/study-rooms/759/lesson', '수업노트'],
];

describe('셸 상단 막대 제목 표', () => {
  test.each(STUDENT_CASES)('T-TTL-S %s -> %s', (path, title) => {
    expect(shellTitleForPath(path, 'ROLE_STUDENT')).toBe(title);
  });

  test.each([
    ['/dashboard/teacher', '학생 현황'],
    ['/dashboard/teacher/best', '이번 주 베스트'],
    ['/dashboard/teacher/my', '마이'],
    ['/dashboard/teacher/students/2787', '학생 상세'],
  ])('T-TTL-T %s -> %s', (path, title) => {
    expect(shellTitleForPath(path, 'ROLE_TEACHER')).toBe(title);
  });
});
