import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { RetroSection } from './retro-section';

const row = {
  id: 1,
  reflectDate: '2026-11-25',
  mood: 'OKAY' as const,
  text: '뿌듯하다',
};

describe('RetroSection 이전 회고 더 보기(A156)', () => {
  it('T-PERF-9 이번 주 회고가 0개여도 시안대로 빈 상태 문구와 "이전 회고 더 보기"가 함께 보이고, 누르면 이전 주를 불러온다', async () => {
    const onLoadOlder = vi.fn();
    render(
      <RetroSection
        title="이번 주 회고"
        rows={[]}
        summary={null}
        onLoadOlder={onLoadOlder}
      />
    );

    expect(screen.getByText('아직 남긴 회고가 없어요')).toBeVisible();
    await userEvent.click(screen.getByTestId('perf-retro-more'));
    expect(onLoadOlder).toHaveBeenCalledTimes(1);
  });

  it('T-PERF-10 회고가 없고 이전 주를 불러올 길도 없으면 더 보기 버튼을 그리지 않는다(거절)', () => {
    render(
      <RetroSection
        title="이번 주 회고"
        rows={[]}
        summary={null}
      />
    );

    expect(screen.queryByTestId('perf-retro-more')).toBeNull();
  });

  it('T-PERF-11 회고가 있으면 기존대로 더 보기 버튼이 보인다', () => {
    render(
      <RetroSection
        title="이번 주 회고"
        rows={[row]}
        summary={null}
        onLoadOlder={vi.fn()}
      />
    );

    expect(screen.getByTestId('perf-retro-more')).toBeVisible();
  });
});

describe('RetroSection 요약 칸의 개수', () => {
  it('T-PERF-12 거절: 이전 주를 불러와도 "이번 주 N회고"는 이번 주 것만 센다', () => {
    vi.useFakeTimers({
      now: new Date('2026-11-26T12:00:00'),
      toFake: ['Date'],
    });
    render(
      <RetroSection
        title="이번 주 회고"
        rows={[row, { ...row, id: 2, reflectDate: '2026-11-18' }]}
        summary={null}
      />
    );

    expect(screen.getByTestId('perf-retro-summary')).toHaveTextContent(
      '이번 주1회고'
    );
    vi.useRealTimers();
  });

  it('T-PERF-FILTER-1 거르기 단추는 보이는 높이 36 class 와 44 누름 영역 넓힘을 함께 쓴다', () => {
    render(
      <RetroSection
        title="이번 주 회고"
        rows={[row]}
        summary={null}
      />
    );
    ['전체', '선생님 편지', '막막했던 날'].forEach((name) => {
      const button = screen.getByRole('button', { name });
      expect(button).toHaveClass('perf-filter', 'after:-inset-y-chip-hit');
    });
  });
});
