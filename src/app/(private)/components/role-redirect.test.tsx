import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RoleRedirect } from './role-redirect';

let query = '';
const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(query),
}));

beforeEach(() => router.replace.mockReset());

describe('프로필을 안 만든 회원을 프로필 화면으로 보낼 때', () => {
  it.each([
    ['from=%2Finvite-return', '/select-role?redirect=%2Finvite-return'],
    ['redirect=%2Finvite-return', '/select-role?redirect=%2Finvite-return'],
    ['token=tk-1', '/select-role?token=tk-1'],
    ['from=%2F%2Fevil.com', '/select-role'],
    ['from=%2Flogin', '/select-role'],
    ['', '/select-role'],
  ])('%s → %s', async (given, expected) => {
    query = given;
    render(<RoleRedirect />);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(expected));
  });
});
