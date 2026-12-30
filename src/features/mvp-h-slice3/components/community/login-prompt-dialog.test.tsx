import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DeclarationLoginSheet } from '../declaration/declaration-login-sheet';
import { LoginPromptDialog } from './login-prompt-dialog';

describe('3.1.11 로그인 안내 제목 줄바꿈', () => {
  it('T-LOGIN-WRAP-3111 낱말 중간에서 꺾지 않는다(응원 안내)', () => {
    render(
      <LoginPromptDialog
        open
        action="응원"
        onClose={vi.fn()}
      />
    );
    expect(screen.getByText('로그인하면 응원할 수 있어요')).toHaveClass(
      'break-keep'
    );
  });

  it('T-LOGIN-WRAP-3111 자기선언 안내도 같다', () => {
    render(
      <DeclarationLoginSheet
        open
        onClose={vi.fn()}
      />
    );
    expect(screen.getByText('로그인하면 응원할 수 있어요')).toHaveClass(
      'break-keep'
    );
  });
});
