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

  it('런처를 누르면 떠 있는 창이 앞에 뜨고(1024 이상) 다시 눌러도 남으며 × 로 닫는다', async () => {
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
    expect(screen.getByTestId('floating-references')).toBeVisible();
    await user.click(screen.getByTestId('edit-rail-references'));
    expect(screen.getByTestId('floating-references')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '닫기' }));
    expect(screen.queryByTestId('floating-references')).toBeNull();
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
    await user.click(screen.getByRole('button', { name: '닫기' }));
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

  it('1023 이하는 아래 시트 한 장(새 창을 열면 앞 시트가 닫힘)이고, 조건해석 런처는 준비 중이라 눌러도 열리지 않는다', async () => {
    const user = userEvent.setup();
    const before = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', {
      value: 390,
      configurable: true,
    });
    try {
      renderWithQuery(
        <EditShell
          rail={{ screen: 'solve' }}
          extraPanels={[
            ...EXTRA,
            {
              id: 'condition',
              label: '조건해석',
              content: <div>조건 내용</div>,
            },
          ]}
        >
          필기
        </EditShell>
      );
      await user.click(screen.getByTestId('edit-rail-history'));
      const sheet = screen.getByTestId('docked-history');
      expect(sheet.className).toMatch(/(^|\s)fixed(\s|$)/);
      // 풀이 화면(rail.screen=solve)은 앱 아래 탭이 없고 아래 도구 줄이 있다: 시안 solve.html:903 은 시트 bottom 을
      // 도구 줄(.bbar) 높이+8 로 둔다. 그래서 탭 바 높이가 아니라 도구 줄 높이(--edit-bar-h)를 띄운다. 어느 쪽이든 바닥 막대와 안 겹친다.
      expect(sheet.className).toContain('--edit-bar-h');
      expect(sheet.className).not.toContain('--spacing-odok-tabbar-height');
      expect(sheet.className).toContain('safe-area-inset-bottom');
      expect(sheet.className).toContain(
        'max-h-[calc(60dvh-var(--edit-bar-h,0px))]'
      );
      expect(sheet.className).toContain('shell:static');
      // 새 창을 열면 앞 시트는 닫힌다
      await user.click(screen.getByTestId('edit-rail-references'));
      expect(screen.queryByTestId('docked-history')).toBeNull();
      expect(screen.getByTestId('docked-references')).toBeVisible();
      // 준비 중: 비활성이고 눌러도 아무 창도 열리지 않는다
      const cond = screen.getByTestId('edit-rail-condition');
      expect(cond).toBeDisabled();
      await user.click(cond);
      expect(screen.queryByTestId('floating-condition')).toBeNull();
      expect(screen.queryByTestId('docked-condition')).toBeNull();
    } finally {
      Object.defineProperty(window, 'innerWidth', {
        value: before,
        configurable: true,
      });
    }
  });
});
