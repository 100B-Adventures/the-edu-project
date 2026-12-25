import { useContext } from 'react';

import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { FocusStrip } from '@/features/edit-shell/components/focus-strip';
import { EditShellActionsContext } from '@/features/edit-shell/model/shell-actions';
import { visibleBand } from '@/shared/components/drawing/lib/visible-band';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

// 3.2.0(D-170): 풀이 셸 칸 첫 누름은 전체 화면이 아니다. 전체 화면은 머리 줄 단추(EditShellActionsContext.setFull)와 Esc 로만 켜고 끈다.
describe('편집 셸 전체 화면(AC-77l · A078·A103·A106)', () => {
  const FullButton = () => {
    const shell = useContext(EditShellActionsContext);
    return (
      <button
        type="button"
        aria-label="전체 화면"
        aria-pressed={shell?.full ?? false}
        onClick={() => shell?.setFull(!shell.full)}
      >
        머리 전체 화면
      </button>
    );
  };
  const open = () =>
    renderWithQuery(
      <EditShell rail={{ screen: 'blank' }}>
        <FullButton />
        <p data-testid="paper">필기 칸</p>
        <button type="button">칸 안 버튼</button>
      </EditShell>
    );
  const root = () => screen.getByTestId('edit-shell-root');

  it('T-ELM-FULL-1 칸을 눌러도(한 번·두 번·열 번) 전체 화면이 되지 않는다', () => {
    open();
    expect(root().getAttribute('data-full')).toBe('false');
    for (let i = 0; i < 10; i++) fireEvent.click(screen.getByTestId('paper'));
    fireEvent.doubleClick(screen.getByTestId('paper'));
    expect(root().getAttribute('data-full')).toBe('false');
    expect(screen.queryByTestId('edit-shell-enter-hint')).toBeNull();
  });

  it('T-ELM-FULL-4 전체 화면이 아니어도 캔버스가 펜을 받는다(pointer-events 를 막지 않고 확대 커서도 두지 않는다)', () => {
    open();
    const body = screen.getByTestId('edit-shell-body');
    expect(body.className).not.toContain('pointer-events-none');
    expect(body.className).not.toContain('cursor-zoom-in');
  });

  it('T-ELM-FULL-5 머리 줄 전체 화면 단추로 켜면 셸이 화면 전체를 덮고 막대는 위·아래에 뜬다', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: '전체 화면' }));
    expect(root().getAttribute('data-full')).toBe('true');
    expect(root().className).toContain('fixed');
    expect(root().className).toContain('inset-0');
    expect(screen.getByTestId('edit-shell-header').className).toContain(
      'fixed'
    );
    expect(screen.getByTestId('edit-bottom-bar').className).toContain('fixed');
    // 가운데 정렬로 뜬 막대가 화면 반쪽 폭으로 줄어 칩이 세로로 쌓이지 않게 내용 폭을 쓴다(F1, 풀이노트 막대)
    expect(screen.getByTestId('edit-bottom-bar').className).toContain(
      'shell:w-max'
    );
  });

  it('T-ELM-FULL-2 칸 안 버튼을 누르면 전체 화면이 되지 않는다(거절)', () => {
    open();
    fireEvent.click(screen.getByText('칸 안 버튼'));
    expect(root().getAttribute('data-full')).toBe('false');
  });

  it('T-ELM-FULL-3 Esc 와 전체 화면 끄기 버튼으로 돌아온다', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: '전체 화면' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(root().getAttribute('data-full')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: '전체 화면' }));
    fireEvent.click(screen.getByTestId('edit-full-exit'));
    expect(root().getAttribute('data-full')).toBe('false');
  });

  it('T-ELM-FULL-BAR 아래 막대는 사진 배치가 보는 표식을 달고 있어 보이는 띠에서 빠진다', () => {
    open();
    const rect = (top: number, height: number) =>
      ({ top, height }) as DOMRect;
    vi.spyOn(
      screen.getByTestId('edit-bottom-bar'),
      'getBoundingClientRect'
    ).mockReturnValue(rect(700, 60));
    const paper = screen.getByTestId('paper');
    vi.spyOn(paper, 'getBoundingClientRect').mockReturnValue(rect(100, 900));

    expect(visibleBand(paper, { w: 600, h: 900 })).toEqual({
      top: 0,
      bottom: 600,
    });
  });

  it('T-ELM-FULL-TOP 머리 줄과 집중 띠는 위 막대 표식을 단다', () => {
    open();
    expect(screen.getByTestId('edit-shell-header')).toHaveAttribute(
      'data-ink-top-bar'
    );
    render(
      <FocusStrip
        title="집중 중"
        onSubSlot={vi.fn()}
        onFull={vi.fn()}
        onOff={vi.fn()}
      />
    );
    expect(screen.getByTestId('focus-strip')).toHaveAttribute(
      'data-ink-top-bar'
    );
  });
});
