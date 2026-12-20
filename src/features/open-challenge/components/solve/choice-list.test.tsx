import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { ChoiceList } from './choice-list';

describe('ChoiceList', () => {
  afterEach(() => cleanup());

  test('선택지 텍스트가 번호(1,2,3...)와 같으면 중복 표시하지 않는다', () => {
    renderWithProviders(
      <ChoiceList
        choices={['1', '2', '3', '4']}
        selected={null}
        onSelect={vi.fn()}
      />
    );

    // 시안 .cho: 원문자 ①~④ 한 번만. 선택지 글이 번호와 같으면 글을 또 그리지 않는다("① 1" 중복 방지).
    const option0 = screen.getByTestId('choice-option-0');
    expect(option0.textContent).toBe('①');
  });

  test('선택지 텍스트가 번호와 다르면 그대로 보여준다', () => {
    renderWithProviders(
      <ChoiceList
        choices={['서울', '부산', '대구', '광주']}
        selected={null}
        onSelect={vi.fn()}
      />
    );

    const option0 = screen.getByTestId('choice-option-0');
    expect(option0.textContent).toBe('①서울');
    expect(screen.getByText('서울')).toBeInTheDocument();
  });
});
