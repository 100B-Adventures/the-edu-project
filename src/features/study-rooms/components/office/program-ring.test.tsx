import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ProgramRing } from './program-ring';

describe('ProgramRing (화면 정의서 day.room 진행 고리)', () => {
  it('T-RING-1 칸 수는 total, 채운 칸은 day 개이고 라벨은 "58일 중 N일차"', () => {
    const { container } = render(
      <ProgramRing
        day={21}
        total={58}
      />
    );
    expect(screen.getByRole('img', { name: '58일 중 21일차' })).toBeVisible();
    const lines = container.querySelectorAll('line');
    expect(lines).toHaveLength(58);
    expect(container.querySelectorAll('line.stroke-orange-9')).toHaveLength(21);
    expect(screen.getByText('58일 중')).toBeVisible();
  });

  it('T-RING-2 마지막 날은 "58일 중" 대신 "마지막 날"', () => {
    render(
      <ProgramRing
        day={58}
        total={58}
      />
    );
    expect(screen.getByText('마지막 날')).toBeVisible();
    expect(screen.queryByText('58일 중')).toBeNull();
  });
});
