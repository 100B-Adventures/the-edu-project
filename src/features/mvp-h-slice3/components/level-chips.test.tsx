import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { LEVEL_GRADE_CHIPS, LevelChips } from './level-chips';

describe('레벨 정보 칩(FDD §20.4.2 LV3)', () => {
  test('T-ELM-LV3 칩을 누르면 같은 문자열 값이 올라가고 고른 칩만 눌림 상태', () => {
    const onPick = vi.fn();
    render(
      <LevelChips
        label="학년"
        options={LEVEL_GRADE_CHIPS}
        value="고2"
        onPick={onPick}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '고3' }));
    expect(onPick).toHaveBeenCalledWith('고3');
    expect(screen.getByRole('button', { name: '고2' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: '고3' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });
});
