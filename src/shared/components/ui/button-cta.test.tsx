import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Button } from './button';

describe('공용 Button 단추 색·그림자 (QA C1·C4)', () => {
  it('BTN-1 주요 단추 배경은 odok-cta, 진한 테두리·그림자선이 없다', () => {
    render(<Button size="cta">시작</Button>);
    const cls = screen.getByRole('button', { name: '시작' }).className;
    expect(cls).toContain('bg-odok-cta');
    expect(cls).not.toContain('bg-orange-9');
    expect(cls).not.toContain('border-orange-10');
    expect(cls).not.toContain('shadow-cta');
  });

  it('BTN-2 흰 단추 글자·테두리는 odok-cta', () => {
    render(<Button variant="secondary">보조</Button>);
    const cls = screen.getByRole('button', { name: '보조' }).className;
    expect(cls).toContain('text-odok-cta');
    expect(cls).toContain('border-odok-cta');
  });
});
