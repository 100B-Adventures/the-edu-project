import { TEACHER, toPublicTeacherName } from '@/shared/constants';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllEnvs());

describe('GEO-05 강사 이름 치환', () => {
  it('이름이 정확히 같으면 회원 id 가 달라도 바꾼다', () => {
    vi.stubEnv('NEXT_PUBLIC_MENTOR_TEACHER_ID', '7');
    expect(toPublicTeacherName(TEACHER.memberName, 7)).toBe(TEACHER.name);
    expect(toPublicTeacherName(TEACHER.memberName, 8)).toBe(TEACHER.name);
  });

  it('이름이 다르거나 일부만 같은 계정은 그대로다', () => {
    vi.stubEnv('NEXT_PUBLIC_MENTOR_TEACHER_ID', '7');
    expect(toPublicTeacherName('김선생', 8)).toBe('김선생');
    const partial = `${TEACHER.memberName}우`;
    expect(toPublicTeacherName(partial, 8)).toBe(partial);
    expect(toPublicTeacherName(partial)).toBe(partial);
  });

  it('회원 id 가 설정값과 같으면 이름에 붙은 말이 있어도 바꾼다', () => {
    vi.stubEnv('NEXT_PUBLIC_MENTOR_TEACHER_ID', '7');
    expect(toPublicTeacherName(`${TEACHER.memberName} 선생님`, 7)).toBe(
      `${TEACHER.name} 선생님`
    );
  });

  it('설정값이 없어도 이름이 정확히 같으면 바꾼다', () => {
    vi.stubEnv('NEXT_PUBLIC_MENTOR_TEACHER_ID', '');
    expect(toPublicTeacherName(TEACHER.memberName)).toBe(TEACHER.name);
    expect(toPublicTeacherName(null)).toBeNull();
  });
});
