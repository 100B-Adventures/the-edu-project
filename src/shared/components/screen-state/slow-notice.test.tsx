import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SlowNotice } from './slow-notice';

const queryFn = vi.fn(() => new Promise<string>(() => {}));
const Screen = () => {
  useQuery({ queryKey: ['slow'], queryFn });
  return (
    <>
      <input aria-label="풀이 메모" />
      <SlowNotice />
    </>
  );
};

describe('SlowNotice', () => {
  const reload = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('location', { ...window.location, reload });
    queryFn.mockClear();
    reload.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('SLOW-1 다시 불러오기는 안 끝난 조회만 다시 부르고 쓰던 입력을 남긴다', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Screen />
      </QueryClientProvider>
    );
    fireEvent.change(screen.getByLabelText('풀이 메모'), {
      target: { value: '쓰던 글' },
    });
    act(() => void vi.advanceTimersByTime(5000));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(queryFn).toHaveBeenCalledTimes(2);
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByLabelText('풀이 메모')).toHaveValue('쓰던 글');
  });

  it('SLOW-2 보이는 칸이 없는 전체 로더에서는 문구를 바꾼다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SlowNotice message="오래 걸리고 있어요 · 로그인을 확인하고 있어요" />
      </QueryClientProvider>
    );
    act(() => void vi.advanceTimersByTime(5000));
    expect(screen.getByRole('status')).toHaveTextContent(
      '오래 걸리고 있어요 · 로그인을 확인하고 있어요'
    );
    expect(screen.getByRole('status')).not.toHaveTextContent('받은 칸부터');
  });
});
