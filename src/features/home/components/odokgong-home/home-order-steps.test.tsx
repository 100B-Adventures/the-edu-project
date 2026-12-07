import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HomeOrderSteps } from './home-order-steps';

describe('홈 전자책 순서 카드 (7회차 QA D7-07)', () => {
  it('T-HOME-STEP-1 전자책·쿠폰·레벨 테스트·수업 신청서 링크가 제 길로 간다', () => {
    render(<HomeOrderSteps levelEnabled />);
    expect(screen.getByText('전자책부터, 이 순서로 와요')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: '메일로 받은 쿠폰이 있어요' })
        .getAttribute('href')
    ).toBe('/checkout');
    expect(
      screen
        .getByRole('link', { name: '레벨 테스트 받기' })
        .getAttribute('href')
    ).toBe('/level');
    expect(
      screen
        .getByRole('link', { name: '수업 신청서 쓰기' })
        .getAttribute('href')
    ).toBe('/dashboard/student/room');
  });

  it('T-HOME-STEP-2 레벨 테스트가 꺼져 있으면 그 링크를 만들지 않는다', () => {
    render(<HomeOrderSteps levelEnabled={false} />);
    expect(screen.queryByRole('link', { name: '레벨 테스트 받기' })).toBeNull();
  });
});
