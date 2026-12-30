import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { SolutionNoteBar } from './solution-note-bar';

vi.mock('@/features/open-challenge/components/solve/solve-tool-bar', () => ({
  SolveToolBar: () => null,
}));

const view = () =>
  render(
    <SolutionNoteBar
      controls={{} as never}
      reasons={[]}
      reasonsPending={false}
      onToggleReason={vi.fn()}
      fixSaved={false}
      saving={false}
      conflictRefreshFailed={false}
      canSave={false}
      fixExp={5}
      blankExp={10}
      photoFull={false}
      onPickPhoto={vi.fn()}
      onSaveFix={vi.fn()}
      onBlank={vi.fn()}
    />
  );

describe('풀이노트 아래 막대', () => {
  test('칩 넷이 다 그려지고, 1024 이상에서 칩 줄은 글자 폭 밑으로 줄지 않는다', () => {
    view();
    const chips = screen.getAllByTestId('stuck-chip');
    expect(chips).toHaveLength(4);
    expect(chips[0]!.parentElement!.parentElement).toHaveClass(
      'shell:min-w-max'
    );
  });

  test('저장과 백지 단추는 한 묶음이라 막대가 꺾여도 갈라지지 않는다', () => {
    view();
    expect(screen.getByTestId('note-save-fix').parentElement).toBe(
      screen.getByTestId('note-to-blank').parentElement
    );
  });

  test('T-SNB-390 폰에서는 칩 안쪽 여백을 줄여 네 칩이 다 들어간다', () => {
    view();
    screen.getAllByTestId('stuck-chip').forEach((chip) => {
      expect(chip).toHaveClass('max-shell:px-2.5', 'min-h-touch-min');
    });
  });
});
