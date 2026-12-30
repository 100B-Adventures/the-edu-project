import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

// jsdom 은 PointerEvent 좌표를 싣지 않아 마우스 이벤트에 pointer 이름을 붙여 보낸다.
const firePointer = (
  target: Element | Window,
  type: string,
  clientX: number,
  clientY: number
) =>
  fireEvent(target, new MouseEvent(type, { bubbles: true, clientX, clientY }));

describe('MVP-H 조각 2 편집 셸 조작', () => {
  it('T-EDS-2 창을 붙이고 떼고 여덟 방향 크기와 전체 화면을 실제 조작한다', async () => {
    const user = userEvent.setup();
    renderWithQuery(
      <EditShell
        extraPanels={[
          {
            id: 'references',
            label: '참고자료',
            content: <div>참고자료 내용</div>,
          },
        ]}
      >
        필기 내용
      </EditShell>
    );

    await user.click(screen.getByRole('button', { name: '개념노트' }));
    await user.click(screen.getByRole('button', { name: '참고자료' }));
    expect(screen.getByText('개념노트 내용')).toBeVisible();
    expect(screen.getByText('참고자료 내용')).toBeVisible();
    expect(screen.getByTestId('docked-concept-note')).toBeVisible();
    expect(screen.getByTestId('docked-references')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '개념노트 창 떼기' }));
    const floating = screen.getByTestId('floating-concept-note');
    expect(floating).toBeVisible();
    expect(
      screen.getAllByRole('button', { name: /방향으로 창 크기 조절/ })
    ).toHaveLength(8);

    await user.click(
      screen.getByRole('button', { name: '개념노트 전체 화면' })
    );
    expect(floating).toHaveClass('inset-0');
    await user.click(
      screen.getByRole('button', { name: '개념노트 전체 화면 닫기' })
    );
    // 시안 solve.html:667 머리 단추 '오른쪽에 붙이기'(T-DOCK-BTN): 누르면 오른쪽 칸에 붙고, 창 머리를 오른쪽 끝 40px 안으로 끌어 놓아도 붙는다(paper-shell 부품 1)
    await user.click(
      screen.getByRole('button', { name: '개념노트 오른쪽에 붙이기' })
    );
    expect(screen.queryByTestId('floating-concept-note')).toBeNull();
    expect(screen.getByTestId('docked-concept-note')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '개념노트 창 떼기' }));
    const dragHead = screen.getByTestId('floating-head-concept-note');
    const dragWin = screen.getByTestId('floating-concept-note');
    const left = parseFloat(dragWin.style.left);
    const top = parseFloat(dragWin.style.top);
    firePointer(dragHead, 'pointerdown', left + 20, top + 10);
    firePointer(window, 'pointermove', window.innerWidth - 10, top + 10);
    firePointer(window, 'pointerup', window.innerWidth - 10, top + 10);
    expect(screen.queryByTestId('floating-concept-note')).toBeNull();
    expect(screen.getByText('개념노트 내용')).toBeVisible();
  });

  it('T-F1-A093 떠 있는 창의 머리를 끌면 창이 따라 움직이고 화면 밖으로는 나가지 않는다(시안 solve.html:732)', async () => {
    localStorage.removeItem('odk.solve.dock');
    const user = userEvent.setup();
    Object.defineProperty(window, 'innerWidth', {
      value: 1440,
      configurable: true,
    });
    Object.defineProperty(window, 'innerHeight', {
      value: 900,
      configurable: true,
    });
    renderWithQuery(<EditShell>필기</EditShell>);
    await user.click(screen.getByRole('button', { name: '개념노트' }));
    await user.click(screen.getByRole('button', { name: '개념노트 창 떼기' }));
    const win = screen.getByTestId('floating-concept-note');
    const head = screen.getByTestId('floating-head-concept-note');
    const x0 = parseFloat(win.style.left);
    const y0 = parseFloat(win.style.top);
    firePointer(head, 'pointerdown', x0 + 20, y0 + 10);
    firePointer(window, 'pointermove', x0 + 120, y0 + 70);
    expect(parseFloat(win.style.left)).toBe(x0 + 100);
    expect(parseFloat(win.style.top)).toBe(y0 + 60);
    firePointer(window, 'pointermove', 99999, 99999);
    expect(parseFloat(win.style.left)).toBe(1440 - 120);
    expect(parseFloat(win.style.top)).toBe(900 - 48);
    firePointer(window, 'pointerup', 0, 0);
    localStorage.removeItem('odk.solve.dock');
  });

  // 시안 solve.html 622·629 줄 .wt: 제목 + 아이콘 버튼. 셸의 모든 도킹 창이 같은 제목줄을 쓴다.
  it('T-EDS-9 도킹 창 제목줄은 창 이름과 아이콘 버튼(글자 없음, 접근성 이름 유지)을 전 창에 같이 준다', () => {
    localStorage.setItem(
      'odk.solve.dock',
      JSON.stringify({
        docked: ['concept-note', 'references'],
        floating: {},
        fullscreenId: null,
      })
    );
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={[
          {
            id: 'references',
            label: '참고자료',
            content: <div>참고자료 내용</div>,
          },
        ]}
      >
        필기 내용
      </EditShell>
    );

    for (const { id, label, shown } of [
      // 개념노트 창 머리는 시안 solve.html #w-note 의 '내 개념노트 고르기', 접근성 이름은 런처 이름 그대로
      { id: 'concept-note', label: '개념노트', shown: '내 개념노트 고르기' },
      { id: 'references', label: '참고자료', shown: '참고자료' },
    ]) {
      const win = within(screen.getByTestId(`docked-${id}`));
      expect(win.getByText(shown)).toBeVisible();
      for (const name of [
        `${label} 창 떼기`,
        `${label} 크게`,
        `${label} 접기`,
        '닫기',
      ]) {
        const button = win.getByRole('button', { name });
        expect(button).toBeVisible();
        expect(button.querySelector('svg')).not.toBeNull();
        expect(button).toHaveTextContent('');
      }
    }
    localStorage.removeItem('odk.solve.dock');
  });

  // 시안 solve.html 261·262·263줄: 붙은 창은 400px(25rem) 한 열을 같이 쓰고, 접으면 제목줄만 남는다.
  it('T-EDS-11 붙은 창은 한 열(25rem)을 같이 쓰고 접기는 내용만 숨긴다', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'odk.solve.dock',
      JSON.stringify({
        docked: ['concept-note', 'references'],
        floating: {},
        fullscreenId: null,
      })
    );
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={[
          {
            id: 'references',
            label: '참고자료',
            content: <div>참고자료 내용</div>,
          },
        ]}
      >
        필기 내용
      </EditShell>
    );
    const stack = screen.getByTestId('docked-stack');
    expect(stack.parentElement?.className).toContain('25rem');
    expect(within(stack).getByTestId('docked-concept-note')).toBeVisible();
    expect(within(stack).getByTestId('docked-references')).toBeVisible();

    const fold = screen.getByRole('button', { name: '참고자료 접기' });
    await user.click(fold);
    expect(fold).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('참고자료 내용').closest('.hidden')).not.toBeNull();
    expect(screen.getByText('개념노트 내용').closest('.hidden')).toBeNull();
    // 시안 263줄 .win.min{min-height:0}: 접힌 창은 제목줄 높이만 쓴다.
    expect(screen.getByTestId('docked-references').className).not.toContain(
      'min-h-35'
    );
    await user.click(fold);
    expect(screen.getByText('참고자료 내용').closest('.hidden')).toBeNull();

    await user.click(screen.getByRole('button', { name: '참고자료 크게' }));
    expect(screen.getByTestId('docked-references').className).toContain(
      'flex-[3]'
    );
    localStorage.removeItem('odk.solve.dock');
  });
});

describe('떠 있는 창 겹침(3.1.10 결함 A319·A320)', () => {
  const rail = () => {
    localStorage.clear();
    Object.defineProperty(window, 'innerWidth', {
      value: 1440,
      configurable: true,
    });
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={[
          {
            id: 'ai-ask',
            label: 'AI 질문',
            content: <p>AI 본문</p>,
          },
        ]}
      >
        필기
      </EditShell>
    );
  };
  const z = (id: string) =>
    Number(screen.getByTestId(`floating-${id}`).style.zIndex);

  it('T-A319 이미 열린 창의 단추를 다시 누르면 닫지 않고 맨 앞으로 올린다', async () => {
    const user = userEvent.setup();
    rail();
    await user.click(screen.getByTestId('edit-rail-concept-note'));
    await user.click(screen.getByTestId('edit-rail-ai-ask'));
    expect(z('ai-ask')).toBeGreaterThan(z('concept-note'));
    await user.click(screen.getByTestId('edit-rail-concept-note'));
    expect(screen.getByTestId('floating-concept-note')).toBeVisible();
    expect(z('concept-note')).toBeGreaterThan(z('ai-ask'));
  });

  it('T-A320 창 본문(portal 내용)을 눌러도 맨 앞으로 온다', async () => {
    const user = userEvent.setup();
    rail();
    await user.click(screen.getByTestId('edit-rail-concept-note'));
    await user.click(screen.getByTestId('edit-rail-ai-ask'));
    fireEvent.pointerDown(screen.getByText('개념노트 내용'));
    expect(z('concept-note')).toBeGreaterThan(z('ai-ask'));
  });
});
