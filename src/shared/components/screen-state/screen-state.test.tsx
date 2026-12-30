import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { ScreenState } from './screen-state';

afterEach(() => vi.useRealTimers());

describe('ScreenState 공통 문구(시안 E-C1·C3·C4)', () => {
  test('T-SS-1 로딩이 5초를 넘으면 "오래 걸리고 있어요" 한 줄이 붙는다', () => {
    vi.useFakeTimers();
    render(<ScreenState status="loading" />);
    expect(screen.queryByTestId('screen-state-slow')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(5100);
    });
    expect(screen.getByTestId('screen-state-slow').textContent).toContain(
      '오래 걸리고 있어요 · 받은 칸부터 먼저 보여 드려요'
    );
    expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeTruthy();
  });

  test('T-SS-2 권한 없음은 남의 것을 알려 주지 않는 문구로 "찾을 수 없어요"', () => {
    render(<ScreenState status="forbidden" />);
    expect(screen.getByText('찾을 수 없어요')).toBeTruthy();
  });

  test('T-SS-3 오프라인 문구는 시안의 인터넷이 끊겼어요 · 저장 안내', () => {
    render(<ScreenState status="offline" />);
    expect(
      screen.getByText('인터넷이 끊겼어요 · 쓰던 건 이 기기에 저장돼요')
    ).toBeTruthy();
    expect(screen.getByText(/연결되면 보내요/)).toBeTruthy();
  });

  test('T-ELM-SH9 권한 없음 화면에도 기본 길 "내 학습으로" 버튼이 있다', () => {
    render(<ScreenState status="forbidden" />);
    expect(screen.getByRole('link', { name: '내 학습으로' })).toHaveAttribute(
      'href',
      '/dashboard/student'
    );
  });
});
