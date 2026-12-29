import { TEACHER, toPublicTeacherName } from '@/shared/constants';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllEnvs());

describe('GEO-05 강사 이름 치환', () => {
  it('회원 id 를 알면 그 id 만 바꾼다', () => {
    vi.stubEnv('NEXT_PUBLIC_MENTOR_TEACHER_ID', '7');
    expect(toPublicTeacherName(TEACHER.memberName, 7)).toBe(TEACHER.name);
    expect(toPublicTeacherName(TEACHER.memberName, 8)).toBe(TEACHER.memberName);
  });

  it('id 를 모르면 이름이 정확히 같을 때만 바꾼다', () => {
    vi.stubEnv('NEXT_PUBLIC_MENTOR_TEACHER_ID', '');
    expect(toPublicTeacherName(TEACHER.memberName)).toBe(TEACHER.name);
    expect(toPublicTeacherName(TEACHER.memberName, 8)).toBe(TEACHER.name);
    const other = `${TEACHER.memberName}우`;
    expect(toPublicTeacherName(other, 8)).toBe(other);
    expect(toPublicTeacherName(null)).toBeNull();
  });
});
