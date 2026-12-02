import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { LEVEL_STEPS } from '../model/level-steps';
import { LevelTestPage } from './level-test-page';

vi.mock('../api/slice3.repository', () => ({
  slice3Repository: {
    startLevel: vi.fn(),
    levelProblems: vi.fn(),
  },
}));

const follows = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('레벨 테스트 화면 틀 (FDD 3.0.7 §19.6, T-FRM-05)', () => {
  beforeEach(() => window.localStorage.clear());

  test('T-FRM-05 구조: 레일 testid 와 단계 8개가 시안 순서로 있고 현재 단계만 aria-current 다', async () => {
    renderWithProviders(<LevelTestPage />);
    const rail = await screen.findByTestId('level-step-rail');
    expect(rail.tagName).toBe('NAV');
    expect(rail).toHaveAccessibleName('레벨 테스트 단계');
    const items = LEVEL_STEPS.map((step) =>
      screen.getByTestId(`level-step-${step.key}`)
    );
    expect(items).toHaveLength(8);
    items.forEach((item, index) => {
      expect(rail.contains(item)).toBe(true);
      expect(item).toHaveTextContent(LEVEL_STEPS[index]!.label);
      if (index > 0) expect(follows(items[index - 1]!, item)).toBe(true);
    });
    const current = items.filter(
      (item) => item.getAttribute('aria-current') === 'step'
    );
    expect(current).toHaveLength(1);
    expect(current[0]).toBe(screen.getByTestId('level-step-intro'));
  });

  test('T-FRM-05 구조: 왼쪽 레일 → 본문 순서, 본문 위에 4px 막대 8칸(1023 이하)이 있다', async () => {
    renderWithProviders(<LevelTestPage />);
    const rail = await screen.findByTestId('level-step-rail');
    const bars = screen.getByTestId('level-step-bars');
    const page = screen.getByTestId('mvp-h-slice3-page');
    const heading = screen.getByRole('heading', { level: 1 });
    expect(bars.querySelectorAll('i')).toHaveLength(8);
    expect(follows(rail, bars)).toBe(true);
    expect(follows(bars, heading)).toBe(true);
    expect(page.contains(rail)).toBe(true);
    expect(rail.className).toContain('hidden');
    expect(bars.className).toContain('shell:hidden');
  });

  test('단계가 바뀌면 현재 표시가 따라간다(시작 전 확인 → 프로필 입력은 form)', async () => {
    renderWithProviders(<LevelTestPage />);
    await screen.findByTestId('level-step-rail');
    const boxes = screen.getAllByRole('checkbox');
    boxes.forEach((box) => fireEvent.click(box));
    fireEvent.click(
      screen.getByRole('button', { name: '레벨 테스트 시작 · 약 25분' })
    );
    expect(screen.getByTestId('level-step-form')).toHaveAttribute(
      'aria-current',
      'step'
    );
    expect(screen.getByTestId('level-step-intro')).toHaveAttribute(
      'data-state',
      'done'
    );
    expect(screen.getByTestId('level-step-ok')).toHaveAttribute(
      'data-state',
      'next'
    );
  });
});
