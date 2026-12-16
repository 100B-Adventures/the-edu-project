import { useState } from 'react';

import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

const EXTRA = [
  { id: 'references', label: '참고자료', content: <div>참고자료 내용</div> },
  {
    id: 'history',
    label: '예전 풀이',
    content: <div>예전 풀이 내용</div>,
    badge: 2,
  },
];

describe('T-FRM-15 편집 셸 오른쪽 도구 줄', () => {
  beforeEach(() => localStorage.clear());

  it('rail 을 켜면 참고 칸에만 창 런처가 있고 아래 도구 줄에는 창 버튼이 없다', async () => {
    renderWithQuery(
      <EditShell
        rail={{ screen: 'blank' }}
        extraPanels={EXTRA}
        bottomBar={<button type="button">다 풀었어요</button>}
      >
        필기
      </EditShell>
    );
    const rail = screen.getByTestId('edit-rrail');
    expect(rail).toHaveAttribute('aria-label', '참고 칸');
    expect(within(rail).getByTestId('edit-rail-concept-note')).toBeVisible();
    expect(within(rail).getByTestId('edit-rail-history')).toHaveTextContent(
      '2'
    );
    const bottom = screen.getByTestId('edit-bottom-bar');
    expect(
      within(bottom).queryByRole('button', { name: '개념노트' })
    ).toBeNull();
    expect(
      within(bottom).getByRole('button', { name: '다 풀었어요' })
    ).toBeVisible();
  });

  it('런처를 누르면 창이 붙고 다시 누르면 닫힌다', async () => {
    const user = userEvent.setup();
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={EXTRA}
      >
        필기
      </EditShell>
    );
    await user.click(screen.getByTestId('edit-rail-references'));
    expect(screen.getByTestId('docked-references')).toBeVisible();
    await user.click(screen.getByTestId('edit-rail-references'));
    expect(screen.queryByTestId('docked-references')).toBeNull();
  });

  it('접으면 런처가 사라지고 새로 열어도 접힌 채다', async () => {
    const user = userEvent.setup();
    const first = renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={EXTRA}
      >
        필기
      </EditShell>
    );
    await user.click(screen.getByTestId('edit-rail-fold'));
    expect(screen.getByTestId('edit-rrail')).toHaveAttribute(
      'data-fold',
      'fold'
    );
    expect(screen.queryByTestId('edit-rail-references')).toBeNull();
    first.unmount();
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={EXTRA}
      >
        필기
      </EditShell>
    );
    expect(screen.getByTestId('edit-rrail')).toHaveAttribute(
      'data-fold',
      'fold'
    );
  });

  it('창을 닫았다 다시 열어도 창 안의 상태(대화 등)가 사라지지 않는다', async () => {
    const user = userEvent.setup();
    const Counter = () => {
      const [count, setCount] = useState(0);
      return (
        <button
          type="button"
          onClick={() => setCount((value) => value + 1)}
        >
          대화 {count}
        </button>
      );
    };
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={[{ id: 'ai-ask', label: 'AI 질문', content: <Counter /> }]}
      >
        필기
      </EditShell>
    );
    await user.click(screen.getByTestId('edit-rail-ai-ask'));
    await user.click(screen.getByRole('button', { name: '대화 0' }));
    expect(screen.getByRole('button', { name: '대화 1' })).toBeVisible();
    await user.click(screen.getByTestId('edit-rail-ai-ask'));
    expect(screen.queryByRole('button', { name: /^대화/ })).toBeNull();
    await user.click(screen.getByTestId('edit-rail-ai-ask'));
    expect(screen.getByRole('button', { name: '대화 1' })).toBeVisible();
  });

  it('머리에 오독공 로고가 있고 홈으로 간다', () => {
    renderWithQuery(<EditShell>필기</EditShell>);
    expect(screen.getByTestId('edit-shell-logo')).toHaveAttribute('href', '/');
  });

  it('rail 을 안 켜면 도구 줄이 없고 아래 줄에 창 버튼이 그대로 있다(회귀)', () => {
    renderWithQuery(<EditShell extraPanels={EXTRA}>필기</EditShell>);
    expect(screen.queryByTestId('edit-rrail')).toBeNull();
    expect(screen.getByRole('button', { name: '참고자료' })).toBeVisible();
  });
});

describe('T-FRM-16 합친 창은 좁은 화면에서 화면 위에 뜬다(시안 solve.html:176·436)', () => {
  beforeEach(() => localStorage.clear());

  it('조건해석은 .cond 전체 높이 오버레이, 나머지 창은 .win 하단 시트이고 shell 이상에서만 흐름에 들어간다', async () => {
    const user = userEvent.setup();
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={[
          ...EXTRA,
          { id: 'condition', label: '조건해석', content: <div>조건 내용</div> },
        ]}
      >
        필기
      </EditShell>
    );
    await user.click(screen.getByTestId('edit-rail-history'));
    await user.click(screen.getByTestId('edit-rail-condition'));
    const sheet = screen.getByTestId('docked-history');
    expect(sheet.className).toMatch(/(^|\s)fixed(\s|$)/);
    expect(sheet.className).toContain('--spacing-odok-tabbar-height');
    expect(sheet.className).toContain('safe-area-inset-bottom');
    expect(sheet.className).toContain('max-h-[70vh]');
    expect(sheet.className).toContain('shell:static');
    expect(sheet.className).not.toContain('top-17.5');
    // 시안 solve.html `.csoon`: 조건해석은 붙는 창이 아니라 풀이 위에 뜨는 작은 시트(오른쪽 96 · 위 96 · 폭 320)
    const cond = screen.getByTestId('floating-condition');
    expect(cond.style.left).toBe(`${window.innerWidth - 96 - 320}px`);
    expect(cond.style.top).toBe('96px');
    expect(cond.style.width).toBe('320px');
    expect(screen.queryByTestId('docked-condition')).toBeNull();
  });
});
