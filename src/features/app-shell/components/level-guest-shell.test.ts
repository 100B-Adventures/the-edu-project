import { describe, expect, it } from 'vitest';

import { levelShellRole } from './level-guest-shell';

describe('레벨 테스트 틀(R15-12)', () => {
  it('T-ELM-LV-SHELL 로그인한 학생·선생님은 역할 셸, 비회원·부모는 비회원 틀', () => {
    expect(levelShellRole('ROLE_STUDENT')).toBe('ROLE_STUDENT');
    expect(levelShellRole('ROLE_TEACHER')).toBe('ROLE_TEACHER');
    expect(levelShellRole(undefined)).toBeNull();
    expect(levelShellRole('ROLE_PARENT')).toBeNull();
  });
});
