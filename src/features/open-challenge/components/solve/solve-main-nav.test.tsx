import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SolveMainNav } from './solve-main-nav';

describe('시안 solve 주 메뉴 칩(FL-11)', () => {
  it('T-SOLVE-NAV-1 58일 진행·내 노트 전체·N회독·커뮤니티 칩이 시안 목적지로 가는 링크다', () => {
    render(<SolveMainNav />);
    const dest: Record<string, string> = {
      '58일 진행': '/dashboard/student/program',
      '내 노트 전체': '/dashboard/student/unit-notes',
      N회독: '/dashboard/student/review',
      '레벨 테스트': '/level',
      커뮤니티: '/community',
    };
    for (const [name, href] of Object.entries(dest)) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    }
    expect(screen.getAllByRole('link')).toHaveLength(5);
  });
});
