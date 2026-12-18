import { describe, expect, it } from 'vitest';

import { showBackFor } from './show-back';

describe('상세 화면 뒤로 버튼(FDD §20.4.8 SH6)', () => {
  it('T-ELM-SH6 여섯 상세 화면에서 켜진다', () => {
    for (const path of [
      '/dashboard/student/unit-notes/12',
      '/dashboard/student/program/days/22',
      '/dashboard/teacher/students/7',
      '/library',
      '/library/3/chapters/8',
      '/lesson',
      '/checkout',
      '/notifications',
    ])
      expect(showBackFor(path), path).toBe(true);
  });
  it('T-ELM-SH6 거절: 목록·홈에는 뒤로 버튼이 없다', () => {
    for (const path of [
      '/dashboard/student',
      '/dashboard/student/unit-notes',
      '/dashboard/teacher/students',
    ])
      expect(showBackFor(path), path).toBe(false);
  });
});
