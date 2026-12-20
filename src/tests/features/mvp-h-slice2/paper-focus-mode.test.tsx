import { useContext } from 'react';

import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { EditShellActionsContext } from '@/features/edit-shell/model/shell-actions';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

const FocusToggle = () => {
  const shell = useContext(EditShellActionsContext);
  return (
    <button
      type="button"
      data-testid="focus-toggle"
      onClick={() => shell?.setFocus(!shell.focus)}
    >
      집중
    </button>
  );
};

describe('T-PS-2 집중 모드(paper-shell 부품 2, 시안 v3.1.10 NKFocus)', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.paperFocus;
  });

  it('T-PS-2a 집중을 켜면 머리줄이 얇은 줄로 바뀌고 메뉴 접힘 표식이 서며, 집중 끄기·Esc 로 돌아온다', async () => {
    const user = userEvent.setup();
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        titleSlot={<FocusToggle />}
      >
        필기
      </EditShell>
    );
    expect(screen.queryByTestId('focus-strip')).toBeNull();
    await user.click(screen.getByTestId('focus-toggle'));
    expect(screen.getByTestId('focus-strip')).toBeVisible();
    expect(document.documentElement.dataset.paperFocus).toBe('true');
    expect(screen.getByTestId('edit-shell-header')).toHaveClass('hidden');
    // 집중 끄기 단추
    await user.click(screen.getByTestId('focus-off'));
    expect(screen.queryByTestId('focus-strip')).toBeNull();
    expect(document.documentElement.dataset.paperFocus).toBeUndefined();
    // 다시 켜고 Esc
    fireEvent.click(screen.getByTestId('focus-toggle'));
    expect(screen.getByTestId('focus-strip')).toBeVisible();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('focus-strip')).toBeNull();
  });

  it('T-PS-2b 집중은 기기에 남아 다음 종이 화면에서도 켜진 채 시작한다', async () => {
    localStorage.setItem('odk.paperFocus', '1');
    renderWithQuery(
      <EditShell rail={{ screen: 'solve' }}>필기</EditShell>
    );
    expect(await screen.findByTestId('focus-strip')).toBeVisible();
  });

  it('T-PS-2c 거절: 저장된 값이 꺼짐이면 집중 줄이 없다', () => {
    localStorage.setItem('odk.paperFocus', '0');
    renderWithQuery(
      <EditShell rail={{ screen: 'solve' }}>필기</EditShell>
    );
    expect(screen.queryByTestId('focus-strip')).toBeNull();
  });
});
