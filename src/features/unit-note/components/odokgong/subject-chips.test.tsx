import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SubjectChips, stepSubject } from './subject-chips';

const subjects = [
  { subject: 'MATH', written: 2 },
  { subject: 'KOREAN', written: 0 },
] as never;

describe('책장 이전/다음(FDD §20.4.17 NL5, 3.1.9 notes.html:160)', () => {
  it('T-ELM-NL5 화살표로 과목을 한 칸씩 넘기고 끝에서 처음으로 돈다', () => {
    expect(stepSubject(['A', 'B', 'C'], 'C', 1)).toBe('A');
    expect(stepSubject(['A', 'B', 'C'], 'A', -1)).toBe('C');
    const onChange = vi.fn();
    render(
      <SubjectChips
        subjects={subjects}
        value="MATH"
        onChange={onChange}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '다음 책장' }));
    expect(onChange).toHaveBeenCalledWith('KOREAN');
    fireEvent.click(screen.getByRole('button', { name: '이전 책장' }));
    expect(onChange).toHaveBeenLastCalledWith('KOREAN');
  });
  it('T-ELM-NL5 거절: 과목이 하나면 화살표를 그리지 않는다', () => {
    render(
      <SubjectChips
        subjects={[subjects[0]] as never}
        value="MATH"
        onChange={vi.fn()}
      />
    );
    expect(screen.queryByRole('button', { name: '이전 책장' })).toBeNull();
  });
});
