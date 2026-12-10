import { DueChip, formatRemaining } from '@/features/today/components/due-chip';
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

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

describe('마감 칩 시안 모양(FDD §20.4.5 TD5, today.html .due)', () => {
  it('T-ELM-TD5 하루 이상은 D-N, 6시간·1시간 미만과 지남은 단계가 다르다', async () => {
    const { formatDue, dueTone } = await import(
      '@/features/today/components/due-chip'
    );
    expect(formatDue(26 * 3600e3 + 5 * 60e3)).toBe('D-1 02:05');
    expect(formatDue(3_661_000)).toBe('01:01:01');
    expect(dueTone(7 * 3600e3)).toBe('calm');
    expect(dueTone(5 * 3600e3)).toBe('near');
    expect(dueTone(30 * 60e3)).toBe('hot');
    expect(dueTone(0)).toBe('late');
  });
});
