import type { ReactNode } from 'react';

import { buildShellNav } from '@/features/app-shell/model/nav-config';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import LearningPage from './page';

let shellEnabled = true;

vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHShellEnabled: () => shellEnabled,
}));

vi.mock('@/features/learning', () => ({
  LearningClient: () => <div data-testid="legacy-learning">기존 내 학습</div>,
}));

vi.mock('@/features/performance/components/performance-page', () => ({
  PerformancePage: () => <div data-testid="performance-page">내 성과</div>,
}));

vi.mock('@/layout', () => ({
  PageLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

describe('/learning MVP-H 내 성과 경로 계약', () => {
  beforeEach(() => {
    shellEnabled = true;
  });

  it('T-PERF-9 MVP-H에서는 화면 목록의 /learning에서 내 성과를 연다', () => {
    render(<LearningPage />);

    expect(screen.getByTestId('performance-page')).toBeVisible();
    expect(screen.queryByTestId('legacy-learning')).not.toBeInTheDocument();

    const nav = buildShellNav({
      role: 'ROLE_STUDENT',
      sliceOneEnabled: true,
    });
    const growth = nav.sidebar.find((item) => item.key === 'growth');
    expect(growth?.href).toBe('/learning');
    expect(growth?.match.test('/dashboard/student/results')).toBe(true);
  });

  it('T-PERF-10 스위치를 끄면 기존 내 학습 허브를 지우지 않고 유지한다', () => {
    shellEnabled = false;
    render(<LearningPage />);

    expect(screen.getByTestId('legacy-learning')).toBeVisible();
    expect(screen.queryByTestId('performance-page')).not.toBeInTheDocument();
  });
});
