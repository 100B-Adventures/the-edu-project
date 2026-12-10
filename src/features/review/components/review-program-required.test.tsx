import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { renderWithProviders } from '@/tests/utils';

import { ReviewProgramRequired } from './review-program-required';

vi.mock('@/features/open-challenge/hooks/use-open-challenge', () => ({
  useOpenChallengeDetailQuery: (id: string) => ({
    data: { topic: `문제 ${id}`, questionImageUrl: null },
  }),
}));

const day = (assignments: unknown[]) => [
  { dayNo: 12, title: '12일차', date: null, assignments },
];
const challenge = (id: number, status: string) => ({
  assignmentKey: `c${id}`,
  type: 'CHALLENGE',
  challengeId: id,
  status,
});

describe('N회독 58일 프로그램 필수 띠(시안 review.html:180~186)', () => {
  beforeEach(() => {
    vi.spyOn(slice3Repository, 'programOrNull').mockResolvedValue({
      currentDay: 12,
      totalDays: 58,
    } as never);
  });
  it('T-REV-REQ-1 오늘 일차에 새로 풀 문제가 있으면 "다 푼 수 / 전체" 와 문제 줄을 그린다', async () => {
    vi.spyOn(slice3Repository, 'programDays').mockResolvedValue(
      day([
        challenge(1, 'DONE'),
        challenge(2, 'TODO'),
        challenge(3, 'TODO'),
      ]) as never
    );
    renderWithProviders(<ReviewProgramRequired />);
    expect(await screen.findByText('58일 프로그램 필수')).toBeVisible();
    expect(screen.getByText('새로 풀 문제')).toBeVisible();
    expect(screen.getAllByText('필수 · 새로 풀기')).toHaveLength(3);
    expect(screen.getByText('풀었어요')).toBeVisible();
  });
  it('T-REV-REQ-2 오늘 일차에 새로 풀 문제가 없으면(노트만 있는 날) 띠를 그리지 않는다(값 없음)', async () => {
    vi.spyOn(slice3Repository, 'programDays').mockResolvedValue(
      day([{ assignmentKey: 'n', type: 'NOTE', challengeId: null, status: 'TODO' }]) as never
    );
    renderWithProviders(<ReviewProgramRequired />);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByTestId('review-program-required')).toBeNull();
  });
});
