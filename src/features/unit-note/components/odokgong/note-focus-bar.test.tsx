import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteFocusBar } from './note-focus';

describe('노트 집중 줄', () => {
  it('사진 메뉴 배치가 보는 위 막대 표식을 단다', () => {
    render(
      <NoteFocusBar
        title="노트"
        index={0}
        total={1}
        onPages={vi.fn()}
        onFull={vi.fn()}
        onExit={vi.fn()}
      />
    );
    expect(screen.getByTestId('note-focus-bar')).toHaveAttribute(
      'data-ink-top-bar'
    );
  });
});
