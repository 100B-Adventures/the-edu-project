import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BackButton } from './back-button';

const router = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

describe('대조표 #155·#161·#162 풀이 화면 뒤로', () => {
  beforeEach(() => {
    router.back.mockReset();
    router.push.mockReset();
    window.history.replaceState(null, '', '/');
  });

  it('T-GAP-SV1a homeHref 가 있으면 router.back 이 아니라 내 학습으로 간다', async () => {
    render(<BackButton homeHref="/dashboard/student" />);
    await userEvent.click(screen.getByRole('button'));
    expect(router.push).toHaveBeenCalledWith('/dashboard/student');
    expect(router.back).not.toHaveBeenCalled();
  });

  it('T-GAP-SV1b 주소창 from 이 같은 사이트 경로면 그쪽으로 가고, 바깥 주소는 무시한다', async () => {
    window.history.replaceState(null, '', '/x?from=/dashboard/student/review');
    const { unmount } = render(<BackButton homeHref="/dashboard/student" />);
    await userEvent.click(screen.getByRole('button'));
    expect(router.push).toHaveBeenLastCalledWith('/dashboard/student/review');
    unmount();
    window.history.replaceState(null, '', '/x?from=//evil.example');
    render(<BackButton homeHref="/dashboard/student" />);
    await userEvent.click(screen.getByRole('button'));
    expect(router.push).toHaveBeenLastCalledWith('/dashboard/student');
  });

  it('T-GAP-SV1c homeHref 가 없으면 예전처럼 router.back 을 쓴다', async () => {
    render(<BackButton />);
    await userEvent.click(screen.getByRole('button'));
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
