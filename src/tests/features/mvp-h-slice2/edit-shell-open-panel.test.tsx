import { useContext } from 'react';

import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { EditShellActionsContext } from '@/features/edit-shell/model/shell-actions';
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

const OpenExplanation = () => {
  const shell = useContext(EditShellActionsContext);
  return (
    <button
      type="button"
      onClick={() => shell?.openPanel('explanation')}
    >
      정답 해설 보기
    </button>
  );
};

const panels = [
  { id: 'explanation', label: '해설', content: <div>해설 내용</div> },
  { id: 'ai-ask', label: 'AI 질문', content: <OpenExplanation /> },
  { id: 'note', label: '노트', content: <div>노트 내용</div> },
];

const openAt = (
  width: number,
  layout: object = { docked: ['ai-ask'], floating: {}, fullscreenId: null }
) => {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: width,
  });
  localStorage.setItem('odk.solve.dock', JSON.stringify(layout));
  renderWithQuery(
    <EditShell
      rail={{ screen: 'solve' }}
      extraPanels={panels}
    >
      필기
    </EditShell>
  );
  fireEvent.click(screen.getByRole('button', { name: '정답 해설 보기' }));
};

describe('창 안에서 다른 창 열기', () => {
  afterEach(() => {
    localStorage.clear();
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 1024,
    });
  });

  it.each([390, 1023])(
    'T-OPEN-NARROW %i 폭은 시트 한 장: 앞 시트를 닫는다',
    (width) => {
      openAt(width);
      expect(screen.getByTestId('docked-explanation')).toBeInTheDocument();
      expect(screen.queryByTestId('docked-ai-ask')).toBeNull();
    }
  );

  it('T-OPEN-KEEP 좁은 폭에서 닫은 창은 저장한 데스크톱 배치에 남는다', () => {
    openAt(390);
    const saved = JSON.parse(localStorage.getItem('odk.solve.dock') ?? '{}');
    expect(saved.docked).toEqual(['ai-ask']);
  });

  it('T-OPEN-FLOAT 좁은 폭 시트를 열면 복원된 떠 있는 창도 닫는다', () => {
    // 1023 이하는 되살릴 때부터 맨 앞 창(떠 있던 AI 질문) 하나만 시트다. 그 안에서 해설을 열면 앞 것은 모두 닫힌다.
    openAt(390, {
      docked: ['note'],
      floating: { 'ai-ask': { x: 10, y: 10, width: 360, height: 400 } },
      fullscreenId: null,
    });
    expect(screen.getByTestId('docked-explanation')).toBeInTheDocument();
    for (const id of ['note', 'ai-ask']) {
      expect(screen.queryByTestId(`docked-${id}`)).toBeNull();
      expect(screen.queryByTestId(`floating-${id}`)).toBeNull();
    }
  });

  it('T-OPEN-WIDE 1024 는 앞 창을 그대로 둔다', () => {
    openAt(1024);
    expect(screen.getByTestId('docked-explanation')).toBeInTheDocument();
    expect(screen.getByTestId('docked-ai-ask')).toBeInTheDocument();
  });
});

describe('1023 이하 아래 시트 손잡이 끌어 닫기', () => {
  afterEach(() => {
    localStorage.clear();
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 1024,
    });
  });

  const drag = (from: Element, dy: number, end = 'pointerup') => {
    fireEvent(
      from,
      new MouseEvent('pointerdown', { bubbles: true, clientY: 400 })
    );
    // 누른 채 움직이는 브라우저 이벤트는 buttons 가 1 이다.
    fireEvent(
      window,
      new MouseEvent('pointermove', { clientY: 400 + dy, buttons: 1 })
    );
    fireEvent(window, new MouseEvent(end, { clientY: 400 + dy }));
  };
  const sheet = () => screen.queryByTestId('docked-explanation');

  it.each(['sheet-handle-explanation', 'docked-head-explanation'])(
    'T-SHEET-DOWN %s 를 아래로 끌면 닫힌다',
    (testId) => {
      openAt(390);
      drag(screen.getByTestId(testId), 200);
      expect(sheet()).toBeNull();
    }
  );

  it('T-SHEET-SHORT 조금만 끌거나 끊긴 끌기는 닫지 않고 제자리로 돌아온다', () => {
    openAt(390);
    drag(screen.getByTestId('sheet-handle-explanation'), 40);
    drag(screen.getByTestId('sheet-handle-explanation'), 200, 'pointercancel');
    expect(sheet()).toBeInTheDocument();
    expect(sheet()?.style.transform).toBe('');
  });

  it('T-SHEET-RIGHT 주 단추가 아닌 누름은 끌기를 시작하지 않는다', () => {
    openAt(390);
    const handle = screen.getByTestId('sheet-handle-explanation');
    fireEvent(
      handle,
      new MouseEvent('pointerdown', {
        bubbles: true,
        button: 2,
        clientY: 400,
      })
    );
    fireEvent(
      window,
      new MouseEvent('pointermove', { clientY: 600, buttons: 2 })
    );
    expect(sheet()?.style.transform).toBe('');
    fireEvent(window, new MouseEvent('pointerup', { clientY: 600 }));
    expect(sheet()).toBeInTheDocument();
  });

  it('T-SHEET-LOST 떼기를 놓치면 누른 단추 없는 이동에서 제자리로 돌아오고 끝난다', () => {
    openAt(390);
    const handle = screen.getByTestId('sheet-handle-explanation');
    fireEvent(
      handle,
      new MouseEvent('pointerdown', { bubbles: true, clientY: 400 })
    );
    fireEvent(
      window,
      new MouseEvent('pointermove', { clientY: 500, buttons: 1 })
    );
    fireEvent(window, new MouseEvent('pointermove', { clientY: 550 }));
    expect(sheet()?.style.transform).toBe('');
    fireEvent(window, new MouseEvent('pointerup', { clientY: 700 }));
    expect(sheet()).toBeInTheDocument();
  });

  it('T-SHEET-BTN 머리의 단추에서 시작한 끌기는 닫지 않는다', () => {
    openAt(390);
    drag(screen.getByRole('button', { name: '해설 접기' }), 200);
    expect(sheet()).toBeInTheDocument();
  });

  it('T-SHEET-WIDE 1024 이상에서는 머리를 아래로 끌어도 닫지 않는다', () => {
    openAt(1024);
    drag(screen.getByTestId('docked-head-explanation'), 200);
    expect(
      document.querySelector('[data-testid$="-explanation"]')
    ).not.toBeNull();
  });
});
