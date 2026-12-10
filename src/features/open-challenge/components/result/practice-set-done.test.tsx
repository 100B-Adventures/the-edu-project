import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PracticeSetDone, showPracticeSetDone } from './practice-set-done';

describe('연습 큐 끝 빈 상태(FDD §20.4.12 SV15, 3.1.9 solve.html:812)', () => {
  it('T-ELM-SV15 큐로 들어왔고 다음 문제가 없으면 N회독으로 가는 빈 상태', () => {
    expect(showPracticeSetDone('7', false)).toBe(true);
    render(<PracticeSetDone />);
    expect(screen.getByText('오늘 풀 문제를 다 풀었어요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'N회독 열기' })).toHaveAttribute(
      'href',
      '/dashboard/student/review'
    );
  });
  it('T-ELM-SV15 거절: 큐가 아니거나 다음 문제가 있으면 안 보인다', () => {
    expect(showPracticeSetDone(null, false)).toBe(false);
    expect(showPracticeSetDone('7', true)).toBe(false);
  });
});
