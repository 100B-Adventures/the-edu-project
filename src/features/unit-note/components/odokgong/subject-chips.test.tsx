import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SubjectChips } from './subject-chips';

const subjects = [
  { subject: 'MATH', written: 2 },
  { subject: 'KOREAN', written: 0 },
] as never;

describe('과목 칩(3.1.9 notes.html:70 .sjt, 기본 보기 fold)', () => {
  it('T-ELM-NL5 칩을 누르면 그 과목으로 바뀐다', () => {
    const onChange = vi.fn();
    render(
      <SubjectChips
        subjects={subjects}
        value="MATH"
        onChange={onChange}
      />
    );
    fireEvent.click(screen.getAllByRole('tab')[1]!);
    expect(onChange).toHaveBeenCalledWith('KOREAN');
  });
  it('T-ELM-NL5 거절: 기본 보기에는 이전·다음 책장 화살표가 없다(시안 look=row 에만 있음)', () => {
    render(
      <SubjectChips
        subjects={subjects}
        value="MATH"
        onChange={vi.fn()}
      />
    );
    expect(screen.queryByRole('button', { name: '이전 책장' })).toBeNull();
    expect(screen.queryByRole('button', { name: '다음 책장' })).toBeNull();
  });
});
