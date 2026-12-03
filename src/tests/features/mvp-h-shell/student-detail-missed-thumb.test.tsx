import {
  ActivityCard,
  StuckList,
} from '@/features/teaching-lesson/components/student-detail/tstudent-sections';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

describe('t.tstudent 못 한 날 X 와 막힌 곳 썸네일 (시안 v3.25.2)', () => {
  afterEach(cleanup);

  it('TS-M1 state MISSED 인 날은 X 로 표시하고 범례에 X 못 한 날을 둔다, 쉬는 날은 X 가 없다', () => {
    const days = [
      { date: '2026-12-01', studyMinutes: 40, state: 'STUDIED', pages: 1 },
      { date: '2026-12-02', studyMinutes: 0, state: 'MISSED', pages: 0 },
      { date: '2026-12-03', studyMinutes: 0, state: null, pages: 0 },
    ];
    render(<ActivityCard days={days} />);
    const bars = screen.getByTestId('tstu-bars').querySelectorAll('li');
    expect(bars[1]?.getAttribute('data-state')).toBe('miss');
    expect(bars[1]?.textContent).toContain('X');
    expect(bars[2]?.getAttribute('data-state')).toBe('off');
    expect(bars[2]?.textContent).not.toContain('X');
    expect(screen.getByText('X 못 한 날')).toBeTruthy();
  });

  it('TS-M2 막힌 곳은 thumbnailUrl 이 있을 때만 그림을 그린다', () => {
    render(
      <StuckList
        items={[
          {
            kind: 'SOLVE_STALL',
            title: 'a',
            at: '2026-12-01T10:00:00',
            detail: null,
            thumbnailUrl: 'https://x/a.png',
          },
          {
            kind: 'QUESTION',
            title: 'b',
            at: '2026-12-01T09:00:00',
            detail: null,
            thumbnailUrl: null,
          },
        ]}
        attached={[]}
        onToggle={() => {}}
      />
    );
    const imgs = screen.getAllByTestId('stuck-thumb');
    expect(imgs).toHaveLength(1);
    expect(imgs[0]?.getAttribute('src')).toBe('https://x/a.png');
  });
});
