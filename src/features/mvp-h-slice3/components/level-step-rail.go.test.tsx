import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { LevelStepRail } from './level-step-rail';

describe('레벨 레일 되돌아가기(FDD §20.4.2 LV1)', () => {
  test('T-ELM-LV1 정보 입력 단계에서 첫 단계를 누르면 intro 로 돌아가고, 다음 단계는 누를 수 없다', () => {
    const onStep = vi.fn();
    render(
      <LevelStepRail
        step="form"
        onStep={onStep}
      />
    );
    fireEvent.click(screen.getByTestId('level-step-go-intro'));
    expect(onStep).toHaveBeenCalledWith('intro');
    expect(screen.queryByTestId('level-step-go-probs')).toBeNull();
    expect(screen.queryByTestId('level-step-go-form')).toBeNull();
  });

  test('T-ELM-LV1 거절: 제출 뒤(onStep 없음)에는 어느 단계도 눌리지 않는다', () => {
    render(<LevelStepRail step="result" />);
    expect(screen.queryByTestId('level-step-go-intro')).toBeNull();
  });
});
