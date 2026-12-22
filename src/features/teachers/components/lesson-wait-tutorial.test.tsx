import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { WaitTutorialCard } from './lesson-wait-tutorial';

const view = vi.hoisted(() => ({ data: undefined as unknown }));
vi.mock('@/features/tutorial/hooks/use-tutorial', () => ({
  useTutorialView: () => ({ data: view.data }),
}));
vi.mock('@/shared/lib/mvp-h-slice', () => ({ isTutorialEnabled: () => true }));

describe('대기 화면 튜토리얼 카드 링크 (시안 lesson-teacher.html prog → tut.start)', () => {
  beforeEach(() => {
    view.data = undefined;
  });

  test('T-FQA5-WT1 아직 안 했으면 튜토리얼 보기는 내 학습(시작 시트)으로 간다', () => {
    view.data = { status: 'OPEN', steps: [], ready: [], fixTarget: null };
    render(<WaitTutorialCard />);
    expect(screen.getByTestId('lesson-wait-tutorial-link')).toHaveAttribute(
      'href',
      '/dashboard/student'
    );
    expect(screen.getByText('튜토리얼 보기')).toBeInTheDocument();
  });

  test('T-FQA5-WT2 하는 중이면 지금 단계로 이어 간다', () => {
    view.data = {
      status: 'OPEN',
      steps: [{ step: 1, doneAt: '2026-12-22T00:00:00' }],
      ready: [],
      fixTarget: null,
    };
    render(<WaitTutorialCard />);
    const link = screen.getByTestId('lesson-wait-tutorial-link');
    expect(link.getAttribute('href')).not.toBe('/dashboard/student');
    expect(link).toHaveTextContent('튜토리얼 이어서 하기 · 1/7');
  });
});
