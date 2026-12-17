import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { OdokgongRegisterHead } from './odokgong-register-head';

vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={String(props.alt ?? '')} src={String(props.src)} />
  ),
}));

describe('가입 화면 머리(pub.signup)', () => {
  test('T-SIGNUP-1 오독공 제목을 보이고 옛 디에듀 문구는 없다', () => {
    render(<OdokgongRegisterHead />);
    const head = screen.getByTestId('odokgong-register-head');
    expect(head).toHaveTextContent('깔끔한 공부 오독공,');
    expect(head).toHaveTextContent('시작해 볼까요?');
    expect(head).not.toHaveTextContent('디에듀');
  });
});
