import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { BestSendBar } from './best-send-bar';

describe('BestSendBar', () => {
  test('T-TBEST-1 고른 개수와 안내만 보이고 개발 설명은 없다', () => {
    render(<BestSendBar count={3} />);
    expect(screen.getByText('3개 골랐어요')).toBeVisible();
    expect(screen.queryByText(/준비 중이에요/)).not.toBeInTheDocument();
  });

  test('T-TBEST-2 알림 발송 API 가 없는 동안 알리기 버튼은 잠겨 있다', () => {
    render(<BestSendBar count={0} />);
    expect(
      screen.getByRole('button', { name: /고른 학생에게 알리기/ })
    ).toBeDisabled();
  });

  test('T-TBEST-3 모든 폭에서 화면 아래에 붙어 따라오고(시안 .sbar sticky bottom:0) 1023 이하는 아래 탭 바로 위다', () => {
    render(<BestSendBar count={3} />);
    const bar = screen.getByTestId('best-send-bar');
    expect(bar.className).toMatch(/(^|\s)sticky(\s|$)/);
    expect(bar.className).toMatch(/(^|\s)bottom-0(\s|$)/);
    expect(bar.className).toContain('max-shell:bottom-[calc(');
  });
});
