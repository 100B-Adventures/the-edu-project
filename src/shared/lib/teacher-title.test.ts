import { describe, expect, it } from 'vitest';

import { withTeacherTitle } from './teacher-title';

describe('선생님 호칭', () => {
  it('T-TT-1 이름 뒤에 한 번만 붙인다', () => {
    expect(withTeacherTitle('조성진')).toBe('조성진 선생님');
    expect(withTeacherTitle(' 정성 선생님 ')).toBe('정성 선생님');
    expect(withTeacherTitle('정성선생님')).toBe('정성선생님');
  });

  it('T-TT-2 이름이 없으면 호칭만 쓴다', () => {
    for (const name of ['', '  ', null, undefined]) {
      expect(withTeacherTitle(name)).toBe('선생님');
    }
  });
});
