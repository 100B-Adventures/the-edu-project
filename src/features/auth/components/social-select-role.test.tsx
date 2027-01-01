import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SocialSelectRole } from './social-select-role';

let query = '';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ refresh: vi.fn() }),
}));
vi.mock('@/features/auth/services/query', () => ({
  useUpdateProfile: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/invite/hooks', () => ({
  useAcceptInvitation: () => ({ acceptInvitation: vi.fn() }),
}));

describe('카카오 첫 가입 역할 기본값(D-192)', () => {
  it.each([[''], ['token=abc']])(
    '주소가 "%s" 이면 학생이 골라져 있다',
    (value) => {
      query = value;
      render(<SocialSelectRole />);

      expect(screen.getByRole('radio', { name: /학생/ })).toBeChecked();
      expect(screen.getByRole('radio', { name: /선생님/ })).not.toBeChecked();
    }
  );
});
