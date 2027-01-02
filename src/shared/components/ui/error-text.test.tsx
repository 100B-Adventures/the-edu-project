import { InviteEmailSection } from '@/features/study-rooms/components/student-invitation/invite-email-section';
import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { ErrorText } from './error-text';

const expectErrorLook = (alert: HTMLElement) => {
  expect(alert).toHaveClass('text-system-warning-text', 'font-field-error');
  expect(alert.querySelector('svg')).toHaveClass('fill-system-warning-text');
};

describe('입력 오류 글', () => {
  test('T-ERR-1 빨간 글과 채운 느낌표로 알린다(시안 .er)', () => {
    renderWithProviders(<ErrorText>이메일이 맞지 않아요</ErrorText>);
    expectErrorLook(screen.getByRole('alert'));
    expect(screen.getByRole('alert')).toHaveTextContent('이메일이 맞지 않아요');
  });

  test('T-ERR-2 초대 이메일 오류도 같은 컴포넌트를 쓴다', () => {
    renderWithProviders(
      <InviteEmailSection
        studyRoomId={1}
        sent={false}
        onSentChange={() => {}}
      />
    );
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: '이메일아님' },
    });
    fireEvent.click(screen.getByRole('button', { name: '요청 보내기' }));
    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('id', 'invite-email-error');
    expectErrorLook(alert);
  });
});
