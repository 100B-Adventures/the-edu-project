import { renderWithProviders } from '@/tests/utils';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { DifferentLineMarks } from './different-line-marks';

describe('시험 항목 A101 해설과 다른 줄 표시 (시안 solve.html:873)', () => {
  beforeEach(() => window.localStorage.clear());

  it('A101-1 다른 줄 표시를 켜고 풀이 그림을 누르면 "해설과 다른 줄" 표시가 생긴다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <DifferentLineMarks solutionNoteId={7}>
        <div style={{ height: 200 }}>풀이</div>
      </DifferentLineMarks>
    );
    expect(screen.getByTestId('diff-line-hint')).toHaveTextContent(
      '해설과 다른 줄을 직접 표시해 보세요'
    );
    await user.click(screen.getByTestId('diff-mark-mode'));
    await user.click(screen.getByTestId('diff-line-catcher'));
    expect(screen.getAllByTestId('diff-line-mark')).toHaveLength(1);
    expect(screen.getByTestId('diff-line-tag')).toHaveTextContent(
      '해설과 다른 줄'
    );
  });

  it('A101-2 거절: 표시 모드가 꺼져 있으면 풀이 그림을 눌러도 표시가 생기지 않는다', () => {
    renderWithProviders(
      <DifferentLineMarks solutionNoteId={8}>
        <div>풀이</div>
      </DifferentLineMarks>
    );
    expect(screen.queryByTestId('diff-line-catcher')).toBeNull();
    expect(screen.queryByTestId('diff-line-mark')).toBeNull();
  });
});
