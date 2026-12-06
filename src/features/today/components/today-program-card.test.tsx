import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { TodayProgramCard } from './today-program-card';

const mocks = vi.hoisted(() => ({
  programOrNull: vi.fn(),
  programDays: vi.fn(),
}));
vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: mocks,
}));

describe('오늘 오른쪽 58일 N일차 카드 (시안 today.html:271, 대조표 #6)', () => {
  beforeEach(() => vi.clearAllMocks());

  test('T-TDY-1 프로그램 학생에게 N일차·제목·진행 줄을 보여 주고 58일 진행으로 간다', async () => {
    mocks.programOrNull.mockResolvedValue({
      currentDay: 22,
      elapsedDays: 26,
      bufferCoupons: 2,
      coupons: [],
    });
    mocks.programDays.mockResolvedValue([
      { dayNo: 22, title: '부정적분의 뜻' },
    ]);
    render(<TodayProgramCard />);
    const card = await screen.findByTestId('today-program-card');
    expect(card).toHaveAttribute('href', '/dashboard/student/program');
    expect(card).toHaveTextContent('부정적분의 뜻');
    expect(card).toHaveTextContent('58일 진행 · 26일째 · 버퍼 쿠폰 2장');
  });

  test('T-TDY-2 프로그램이 없으면(조회 실패) 칸을 그리지 않는다', async () => {
    mocks.programOrNull.mockResolvedValue(null);
    mocks.programDays.mockRejectedValue(new Error('no program'));
    render(<TodayProgramCard />);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('today-program-card')).toBeNull();
  });
});
