import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteActionBar } from './note-view-floating';

describe('개념노트 아래 막대', () => {
  it.each([false, true])(
    '붙인 사진 자리를 잴 때 빼도록 표식을 단다(전체 화면 %s)',
    (full) => {
      render(
        <NoteActionBar
          ink={{ saving: false, save: vi.fn() } as never}
          full={full}
          onPhoto={vi.fn()}
        />
      );
      expect(screen.getByTestId('note-action-bar')).toHaveAttribute(
        'data-ink-bottom-bar'
      );
    }
  );
});
