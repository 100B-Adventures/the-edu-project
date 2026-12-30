import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StaleVersionReload } from './stale-version-reload';

const nav = vi.hoisted(() => ({ pathname: '/a' }));

vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));
vi.mock('@/shared/lib/app-version', () => ({
  APP_VERSION_IDENTITY: '1.0.0+aaaaaaa',
}));

describe('P-02 새 배포와 쓰던 화면', () => {
  const reload = vi.fn();
  const original = window.location;
  let server = { version: '1.0.0', commit: 'aaaaaaa' };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('NODE_ENV', 'production');
    reload.mockClear();
    window.sessionStorage.clear();
    nav.pathname = '/a';
    server = { version: '1.0.0', commit: 'aaaaaaa' };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => server }))
    );
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { reload },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: original,
    });
  });

  it('[P-02 거절] 머무는 화면은 새로고침하지 않고 버튼만 보이며, 화면을 옮기면 새 판이 된다', async () => {
    const view = render(<StaleVersionReload />);
    await act(() => vi.advanceTimersByTimeAsync(0));

    server = { version: '1.0.1', commit: 'bbbbbbb' };
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(5 * 60_000);
    });
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByTestId('new-version-notice')).toBeInTheDocument();

    nav.pathname = '/b';
    view.rerender(<StaleVersionReload />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
