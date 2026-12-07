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
    // D7-03: 유료 학생에게도 이번 주 공부 카드와 계획 바꾸기가 보인다(할 일 0건이면 0건 문구).
    expect(screen.getByTestId('week-study-card')).toBeVisible();
    expect(
      screen.getByText('이번 주 할 일을 아직 안 정했어요')
    ).toBeVisible();
    expect(screen.getByRole('button', { name: '계획 바꾸기' })).toBeVisible();
  });
});
