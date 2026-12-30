import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StreakBanner } from './streak-banner';

describe('연속 도전 배너', () => {
  it('폭이 모자라면 일차 줄이 카드 밖으로 나가지 않고 다음 줄로 내려간다', () => {
    const { container } = render(
      <StreakBanner
        streakDays={2}
        todayCompleted={false}
      />
    );
    expect(container.firstChild).toHaveClass('sm:flex-wrap');
    expect(screen.getByText('7일차')).toBeInTheDocument();
  });
});
