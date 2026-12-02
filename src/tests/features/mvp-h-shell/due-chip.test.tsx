import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DueChip, formatRemaining } from '@/features/today/components/due-chip';

describe('마감 칩(FDD TD5)', () => {
  afterEach(() => vi.useRealTimers());

  it('T-DUE01 남은 시간을 시:분:초로 그리고 1초마다 줄어든다, 수업이면 수업까지', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T00:00:00Z'));
    render(
      <DueChip
        dueAt="2026-12-02T14:31:42Z"
        dueKind="LESSON"
      />
    );
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    const chip = screen.getByTestId('due-chip');
    expect(chip.textContent).toContain('수업까지');
    expect(chip.textContent).toContain('14:31:41');
  });

  it('T-DUE03 마감 칩은 한 줄 알약이다(줄바꿈 없음·숫자 폭 고정)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T00:00:00Z'));
    render(
      <DueChip
        dueAt="2026-12-02T10:36:34Z"
        dueKind="DEADLINE"
      />
    );
    const chip = screen.getByTestId('due-chip');
    expect(chip).toHaveClass('whitespace-nowrap', 'tabular-nums', 'shrink-0');
  });

  it('T-DUE02 마감 값이 없거나 지났으면 칸을 그리지 않는다', () => {
    const { container, rerender } = render(
      <DueChip
        dueAt={null}
        dueKind={null}
      />
    );
    expect(container.firstChild).toBeNull();
    rerender(
      <DueChip
        dueAt="2020-01-01T00:00:00Z"
        dueKind="DEADLINE"
      />
    );
    expect(container.firstChild).toBeNull();
    expect(formatRemaining(3_661_000)).toBe('01:01:01');
  });
});
