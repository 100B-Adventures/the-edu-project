import { useContext } from 'react';

import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { EditShellActionsContext } from '@/features/edit-shell/model/shell-actions';
import { SolveHeaderActions } from '@/features/open-challenge/components/solve/solve-header-actions';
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

const open = (screenName: 'solve' | 'blank', oneLineFull = false) => {
  renderWithQuery(
    <EditShell
      rail={{ screen: screenName }}
      oneLineFull={oneLineFull}
      statusSlot={
        <>
          <SolveHeaderActions
            challengeId={1}
            orientation="row"
            onOrientationChange={() => {}}
          />
          <EnterFull />
        </>
      }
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
    open('solve', true);
    const header = screen.getByTestId('edit-shell-header');
    expect(header).toHaveClass('shell:flex-nowrap');
    const lineBreak = screen.getByTestId('edit-header-break');
    expect(lineBreak.className).not.toContain('group-data-[full=true]');
    expect(screen.getByTestId('edit-view-switch').className).not.toContain(
      'order-11'
    );
    // 배치 토글은 보기 전환 뒤, 포인트 앞(order-2 < order-3).
    expect(screen.getByTestId('solve-layout-slot')).toHaveClass(
      'shell:order-2'
    );
    expect(screen.getByTestId('solve-layout-slot').className).not.toContain(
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

  it('T-EDS-FULL3 풀이노트(rail 은 solve, 한 줄 지정 없음)는 예전 두 줄 그대로다', () => {
    open('solve');
    expect(screen.getByTestId('edit-header-break').className).toContain(
      'group-data-[full=true]'
    );
    expect(screen.getByTestId('solve-layout-slot').className).toContain(
      'order-11'
    );
  });
});
