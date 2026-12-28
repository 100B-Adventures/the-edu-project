import { useContext } from 'react';

import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { EditShellActionsContext } from '@/features/edit-shell/model/shell-actions';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

const EnterFull = () => {
  const shell = useContext(EditShellActionsContext);
  return (
    <button
      type="button"
      onClick={() => shell?.setFull(true)}
    >
      켜기
    </button>
  );
};

const open = (screenName: 'solve' | 'blank') => {
  renderWithQuery(
    <EditShell
      rail={{ screen: screenName }}
      statusSlot={<EnterFull />}
    >
      {() => <div>문제</div>}
    </EditShell>
  );
  fireEvent.click(screen.getByRole('button', { name: '켜기' }));
  expect(screen.getByTestId('edit-shell-root')).toHaveAttribute(
    'data-full',
    'true'
  );
};

describe('T-EDS-FULL 1024 전체 화면 머리', () => {
  it('T-EDS-FULL1 풀이 화면은 둘째 줄을 만드는 class 가 없다', () => {
    open('solve');
    const header = screen.getByTestId('edit-shell-header');
    expect(header).toHaveClass('shell:flex-nowrap');
    const lineBreak = screen.getByTestId('edit-header-break');
    expect(lineBreak.className).not.toContain('group-data-[full=true]');
    expect(screen.getByTestId('edit-view-switch').className).not.toContain(
      'order-11'
    );
  });

  it('T-EDS-FULL2 백지 화면의 두 줄은 그대로다', () => {
    open('blank');
    expect(screen.getByTestId('edit-header-break').className).toContain(
      'group-data-[full=true]'
    );
    expect(screen.getByTestId('edit-view-switch').className).toContain(
      'order-11'
    );
  });
});
