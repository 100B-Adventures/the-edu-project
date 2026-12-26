import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EditRail } from './edit-rail';

const rail = (badge: number) =>
  render(
    <EditRail
      launchers={[{ id: 'history', label: '예전 풀이', badge }]}
      isOpen={() => false}
      onToggle={vi.fn()}
      fold="open"
      onFoldChange={vi.fn()}
    />
  );

describe('오른쪽 도구 줄 배지', () => {
  it('99 를 넘으면 눈에는 99+ 이고 접근성 이름에는 실제 수가 남는다', () => {
    rail(470);
    const button = screen.getByRole('button', { name: /예전 풀이/ });
    expect(button).toHaveAccessibleName(/470/);
    expect(button).not.toHaveAccessibleName(/99\+/);
    expect(screen.getByText('99+')).toBeInTheDocument();
  });

  it('99 이하는 그 수를 그대로 읽는다', () => {
    rail(99);
    expect(
      screen.getByRole('button', { name: /예전 풀이/ })
    ).toHaveAccessibleName(/99$/);
  });
});
