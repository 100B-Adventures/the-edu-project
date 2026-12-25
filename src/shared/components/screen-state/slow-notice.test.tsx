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

  const press = async () => {
    act(() => void vi.advanceTimersByTime(5000));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
      await vi.advanceTimersByTimeAsync(10);
    });
  };

  it('SLOW-3 실패한 조회가 따로 있어도 받는 중인 조회까지 다시 부른다', async () => {
    const failed = vi.fn(() => Promise.reject(new Error('x')));
    let calls = 0;
    const refreshing = vi.fn(() =>
      ++calls === 1 ? Promise.resolve('a') : new Promise<string>(() => {})
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const Mixed = () => {
      useQuery({ queryKey: ['failed'], queryFn: failed });
      const q = useQuery({ queryKey: ['refreshing'], queryFn: refreshing });
      return (
        <>
          <button onClick={() => void q.refetch()}>새로 받기</button>
          <SlowNotice />
        </>
      );
    };
    render(
      <QueryClientProvider client={client}>
        <Mixed />
      </QueryClientProvider>
    );
    await act(async () => void (await vi.advanceTimersByTimeAsync(10)));
    fireEvent.click(screen.getByRole('button', { name: '새로 받기' }));
    await press();
    expect(refreshing).toHaveBeenCalledTimes(3);
    expect(failed).toHaveBeenCalledTimes(2);
  });

  it('SLOW-4 기다리는 조회가 없어도 새로고침하지 않고 쓰던 입력을 남긴다', async () => {
    const done = vi.fn(() => Promise.resolve('a'));
    const Loaded = () => {
      useQuery({ queryKey: ['done'], queryFn: done });
      return (
        <>
          <input aria-label="풀이 메모" />
          <SlowNotice />
        </>
      );
    };
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Loaded />
      </QueryClientProvider>
    );
    await act(async () => void (await vi.advanceTimersByTimeAsync(10)));
    fireEvent.change(screen.getByLabelText('풀이 메모'), {
      target: { value: '쓰던 글' },
    });
    await press();
    expect(reload).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('풀이 메모')).toHaveValue('쓰던 글');
  });

  it('SLOW-5 입력이 없는 전체 로더는 다시 부를 조회가 없으면 화면을 새로 받는다', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SlowNotice reloadWhenIdle />
      </QueryClientProvider>
    );
    await press();
    expect(reload).toHaveBeenCalledTimes(1);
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
