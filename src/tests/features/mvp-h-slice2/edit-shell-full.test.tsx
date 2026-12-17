import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

// 시안 v3.1.9 solve.html:793·824~825 goFull: 칸을 누르면 화면 전체, Esc·'전체 화면 끄기'로 복귀.
describe('편집 셸 전체 화면(시안 solve.html:824)', () => {
  const open = () =>
    renderWithQuery(
      <EditShell rail={{ screen: 'blank' }}>
        <p data-testid="paper">필기 칸</p>
        <button type="button">칸 안 버튼</button>
      </EditShell>
    );

  it('T-ELM-FULL-1 칸을 누르면 셸이 화면 전체를 덮고 막대는 위·아래에 뜬다', () => {
    open();
    const root = screen.getByTestId('edit-shell-root');
    expect(root.getAttribute('data-full')).toBe('false');
    fireEvent.click(screen.getByTestId('paper'));
    expect(root.getAttribute('data-full')).toBe('true');
    expect(root.className).toContain('fixed');
    expect(root.className).toContain('inset-0');
    expect(screen.getByTestId('edit-shell-header').className).toContain(
      'fixed'
    );
    expect(screen.getByTestId('edit-bottom-bar').className).toContain('fixed');
    // 가운데 정렬로 뜬 막대가 화면 반쪽 폭으로 줄어 칩이 세로로 쌓이지 않게 내용 폭을 쓴다(F1, 풀이노트 막대)
    expect(screen.getByTestId('edit-bottom-bar').className).toContain(
      'shell:w-max'
    );
  });

  it('T-ELM-FULL-4 크게 열리기 전에는 캔버스가 펜을 받지 않고, 크게 열면 "이제 써요" 안내가 뜬다(R16-09: 시안 solve.html:274·824)', () => {
    open();
    const body = screen.getByTestId('edit-shell-body');
    expect(body.className).toContain('[&_canvas]:pointer-events-none');
    expect(screen.queryByTestId('edit-shell-enter-hint')).toBeNull();
    fireEvent.click(screen.getByTestId('paper'));
    expect(body.className).not.toContain('[&_canvas]:pointer-events-none');
    expect(screen.getByTestId('edit-shell-enter-hint')).toHaveTextContent(
      '크게 열었어요 · 이제 써요'
    );
  });

  it('T-ELM-FULL-2 칸 안 버튼을 누르면 전체 화면이 되지 않는다(거절)', () => {
    open();
    fireEvent.click(screen.getByText('칸 안 버튼'));
    expect(
      screen.getByTestId('edit-shell-root').getAttribute('data-full')
    ).toBe('false');
  });

  it('T-ELM-FULL-3 Esc 와 전체 화면 끄기 버튼으로 돌아온다', () => {
    open();
    fireEvent.click(screen.getByTestId('paper'));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.getByTestId('edit-shell-root').getAttribute('data-full')
    ).toBe('false');
    fireEvent.click(screen.getByTestId('paper'));
    fireEvent.click(screen.getByTestId('edit-full-exit'));
    expect(
      screen.getByTestId('edit-shell-root').getAttribute('data-full')
    ).toBe('false');
  });
});
