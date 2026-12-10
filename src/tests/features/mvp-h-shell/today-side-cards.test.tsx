import { TodaySideCards } from '@/features/today/components/today-side-cards';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ track: 'FREE' as string }));
vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({
    data: { track: mocks.track, primaryStudyRoomId: 7, studyRoomCount: 1 },
  }),
}));

describe('오늘 오른쪽 카드(시안 today.html #side, TD12)', () => {
  it('T-SIDE01 무료 학생은 이번 주 공부 카드(막대·N개 중 M개)의 계획 바꾸기가 연간 탭으로 가게 하고 레벨 테스트 입구가 있다', () => {
    mocks.track = 'FREE';
    const onChangeGoal = vi.fn();
    render(
      <TodaySideCards
        onChangeGoal={onChangeGoal}
        done={3}
        total={5}
      />
    );
    expect(screen.getByText('이번 주 공부')).toBeTruthy();
    expect(screen.getByText('이번 주 할 일 5개 중 3개')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
      '3'
    );
    fireEvent.click(screen.getByRole('button', { name: '계획 바꾸기' }));
    expect(onChangeGoal).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('link', { name: '58일 레벨 테스트' })
    ).toHaveAttribute('href', '/level');
  });

  it('T-SIDE02 1:1 학생은 다음 수업 카드가 수업노트 화면으로, 58일 학생은 진행 화면으로 간다', () => {
    mocks.track = 'ONE';
    const { unmount } = render(<TodaySideCards onChangeGoal={vi.fn()} />);
    expect(screen.getByRole('link', { name: /다음 수업/ })).toHaveAttribute(
      'href',
      '/study-rooms/7/lesson'
    );
    expect(screen.queryByRole('button', { name: '계획 바꾸기' })).toBeNull();
    unmount();
    mocks.track = 'PAID';
    render(<TodaySideCards onChangeGoal={vi.fn()} />);
    // 58일 학생의 진행 카드는 오른쪽 위 TodayProgramCard 한 장뿐이다(중복 카드 없음).
    expect(screen.queryByRole('link', { name: /58일 진행/ })).toBeNull();
    // 시안 3.1.9 today.html:278~282 drawSide: '이번 주 공부'는 무료 학생에게만(D-160: 3.1.9 가 기준, D7-03 대체).
    expect(screen.queryByTestId('week-study-card')).toBeNull();
    expect(screen.queryByRole('button', { name: '계획 바꾸기' })).toBeNull();
  });
});
