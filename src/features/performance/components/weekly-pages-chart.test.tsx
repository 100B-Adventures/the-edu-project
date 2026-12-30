import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WeeklyPagesChart } from './weekly-pages-chart';

const weeks = Array.from({ length: 9 }, (_, index) => ({
  weekStart: `2026-11-0${index + 1}`,
  pages: index + 1,
  blankSolves: 0,
  reviews: 0,
}));
const total = { pages: 45, blankSolves: 0, reviews: 0 };

const atWidth = (width: number) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width <= Number(/max-width:\s*([\d.]+)px/.exec(query)?.[1] ?? -1),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));

describe('WeeklyPagesChart 처음 위치', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    [390, 700],
    [1024, 0],
  ])(
    '%i 폭에서 넘치는 주별 막대의 처음 위치는 %i 이다',
    async (width, left) => {
      atWidth(width);
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(
        700
      );
      render(
        <WeeklyPagesChart
          weeks={weeks}
          period="week"
          total={total}
        />
      );
      await vi.waitFor(() =>
        expect(screen.getByTestId('perf-chart-scroll').scrollLeft).toBe(left)
      );
    }
  );
});
