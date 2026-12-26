import { ViewModeSwitch } from '@/features/edit-shell/components/view-mode-switch';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

describe('디자인 비교 묶음 A(시안 3.1.9 solve.html)', () => {
  it('G3 켜진 보기 방식은 주황 테두리, 묶음은 테두리 있는 흰 상자', () => {
    render(
      <ViewModeSwitch
        value="split"
        onChange={() => undefined}
      />
    );
    expect(screen.getByRole('tab', { name: '반반' })).toHaveClass(
      'ring-orange-9',
      'text-orange-9'
    );
    expect(screen.getByRole('tablist')).toHaveClass(
      'bg-gray-white',
      'border',
      'w-fit'
    );
    expect(screen.getByTestId('view-mode-tip')).toHaveClass(
      'bg-orange-9',
      'rounded-md'
    );
  });
});
