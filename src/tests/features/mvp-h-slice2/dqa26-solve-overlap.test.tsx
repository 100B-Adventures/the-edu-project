import { useContext } from 'react';

import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

const shell = () =>
  renderWithQuery(
    <EditShell
      rail={{ screen: 'solve' }}
      bottomBar={<button type="button">풀이 제출</button>}
    >
      필기
    </EditShell>
  );

describe('DQA-26 아래 막대와 겹침', () => {
  beforeEach(() => localStorage.clear());

  it('폰 참고 칸은 화면에 고정하지 않고 본문 줄 안에서 막대 높이 위에 붙는다', () => {
    shell();
    const rail = screen.getByTestId('edit-rrail');
    expect(rail.className).not.toContain('max-shell:fixed');
    expect(rail.className).toContain('max-shell:sticky');
    expect(rail.className).toContain(
      'max-shell:bottom-[calc(var(--edit-bar-h,7.75rem)+env(safe-area-inset-bottom)+0.5rem)]'
    );
    const column = rail.parentElement!;
    expect(column.className).toContain('max-shell:absolute');
    expect(column.className).toContain('max-shell:bottom-0');
    expect(column.className).toContain('max-shell:-top-24');
    // 1024 이상 풀이 화면은 감싼 칸이 화면 아래 끝까지 이어지는 세로줄이다(시안 solve.html .rrail bottom:0).
    expect(column.className).toContain('shell:self-stretch');
    expect(column.className).toContain('shell:border-l');
    expect(column.className).not.toContain('shell:contents');
  });

  it('전체 화면 본문은 막대 높이만큼 아래를 비우고 내용만큼 늘어난다', async () => {
    const { default: userEvent } = await import('@testing-library/user-event');
    const { EditShellActionsContext } = await import(
      '@/features/edit-shell/model/shell-actions'
    );
    const Enter = () => {
      const actions = useContext(EditShellActionsContext);
      return (
        <button
          type="button"
          onClick={() => actions?.setFull(true)}
        >
          전체
        </button>
      );
    };
    renderWithQuery(
      <EditShell rail={{ screen: 'solve' }}>
        <Enter />
      </EditShell>
    );
    await userEvent.setup().click(screen.getByRole('button', { name: '전체' }));
    const row =
      screen.getByTestId('edit-shell-body').parentElement!.parentElement!;
    expect(row.className).toContain(
      'shell:pb-[max(7rem,calc(var(--edit-bar-h,0px)+2rem))]'
    );
    expect(row.className).toContain(
      'pb-[max(9.5rem,calc(var(--edit-bar-h,0px)+2rem))]'
    );
    expect(row.className).not.toContain('shell:pb-28');
    // flex-1(기본 0%)이면 줄이 화면 높이에 묶여 아래 여백이 내용 밑에 생기지 않는다.
    expect(row.className).toContain('shell:flex-[1_0_auto]');
    expect(row.className.split(' ')).not.toContain('shell:flex-1');
    // 1023 이하도 줄어들면 안 된다. 줄이 화면 높이에 묶이면 참고 칸이 밀려 사라지고 맨 끝이 막대에 가린다.
    expect(row.className.split(' ')).toContain('shrink-0');
  });

  it('풀이 화면은 본문 아래에 막대 높이만큼 빈 띠를 두지 않는다(끝에서 막대가 떠오르지 않게)', () => {
    const css = readFileSync('src/styles/mvp-h-shell.css', 'utf8');
    expect(css).not.toContain('data-edit-bar-solve');
  });
});
