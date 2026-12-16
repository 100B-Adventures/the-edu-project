import { ConditionComingSoon } from '@/features/solution-note/components/condition-coming-soon';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

describe('MVP-H 조각 2 조건해석', () => {
  it('T-COND-1 준비 중 안내 한 장만 보이고 입력은 없다', () => {
    const { container } = render(<ConditionComingSoon />);

    // 시안 3.1.9 solve.html .csoon: 제목 '조건해석 [준비 중]' · 한 문장 · '문제 풀이로 돌아가기'
    expect(
      screen.getByRole('heading', { name: /조건해석\s*준비 중/ })
    ).toBeVisible();
    expect(
      screen.getByText(
        '긴 문제를 한 문장씩 끊어 읽고, 조건을 하나씩 식으로 옮기는 도구예요.'
      )
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: '문제 풀이로 돌아가기' })
    ).toBeVisible();
    expect(container.textContent).not.toContain('알림');
    expect(container.querySelectorAll('input, textarea, select')).toHaveLength(
      0
    );
    expect(container.querySelectorAll('[data-condition-card]')).toHaveLength(1);
  });
});
