import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Header } from './header';

vi.mock('next/navigation', () => ({
  usePathname: () => '/select-role',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('가입 끝내기 머리(시안 pub.signup)', () => {
  it('로고만 있고 버튼과 링크가 없다', () => {
    render(<Header />);
    expect(screen.getByLabelText('오독공')).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
