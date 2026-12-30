import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

const panels = [
  { id: 'explanation', label: '해설', content: <div>해설 내용</div> },
  { id: 'references', label: '참고자료', content: <div>참고자료 내용</div> },
  { id: 'memo', label: '메모', content: <div>메모 내용</div> },
];
const shell = (beforeSubmit = false) =>
  renderWithQuery(
    <EditShell
      rail={{ screen: 'solve' }}
      extraPanels={panels}
      {...(beforeSubmit
        ? { coverSheet: true }
        : { initialFloating: 'explanation' })}
    >
      <div data-testid="solve-problem">문제</div>
    </EditShell>
  );

const save = (layout: object) =>
  localStorage.setItem(
    'odk.solve.dock',
    JSON.stringify({ docked: [], floating: {}, fullscreenId: null, ...layout })
  );
const stored = (key = 'odk.solve.dock') =>
  JSON.parse(localStorage.getItem(key) ?? '{}');
const width = window.innerWidth;
const resize = (value: number) =>
  Object.defineProperty(window, 'innerWidth', { value, configurable: true });

/** 문제 칸 폭은 붙은 칸이 그려졌는지에 따라 달라진다(실제 1024: 붙이면 700 → 300). */
const layout = (withDock: number, withoutDock = 700) => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      const id = this.getAttribute('data-testid');
      const docked = document.querySelector('[data-testid="docked-stack"]');
      const [x, w] =
        id === 'solve-problem'
          ? [224, docked ? withDock : withoutDock]
          : id === 'docked-stack'
            ? [531, 400]
            : [0, 0];
      return { x, left: x, right: x + w, width: w, height: 600 } as DOMRect;
    }
  );
};
const explanationWindow = async () => {
  const {
    left,
    width: w,
    top,
  } = (await screen.findByTestId('floating-explanation')).style;
  return {
    left: parseInt(left, 10),
    width: parseInt(w, 10),
    top: parseInt(top, 10),
  };
};

// 앞 시험이 남긴 저장 배치·화면 폭을 물려받지 않는다(CI 에서 T-EDS-DP3 이 440 을 읽은 적이 있다).
beforeEach(() => {
  localStorage.clear();
  resize(1024);
});
afterEach(() => {
  // 먼저 화면을 내린 뒤 지운다. 떠 있는 채로 지우면 그 화면이 배치를 다시 적을 수 있다.
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  resize(width);
});

describe('T-EDS-DP 스스로 여는 해설 창은 붙여 둔 창을 덮지 않는다(day.solnote C6·:64)', () => {
  it('T-EDS-DP1 1024: 좁아진 문제 칸 −16 에 맞추고 붙은 칸 왼쪽에 펼쳐 연다', async () => {
    layout(300);
    save({ docked: ['references'] });
    shell();
    const win = await explanationWindow();
    expect(win.width).toBe(284);
    expect(win.left + win.width).toBeLessThanOrEqual(524 - 8);
    expect(win.top).toBe(84);
  });

  it('T-EDS-DP2 1440: 문제 칸이 376 이상이면 붙은 창이 있어도 440 이고 붙은 칸을 넘지 않는다', async () => {
    layout(500, 1100);
    save({ docked: ['references'] });
    shell();
    const win = await explanationWindow();
    expect(win.width).toBe(440);
    expect(win.left + win.width).toBeLessThanOrEqual(724 - 8);
  });

  it('T-EDS-DP3 거절: 붙은 창이 없으면 좁은 문제 칸에서도 최소 360 이다', async () => {
    layout(300, 300);
    shell();
    expect((await explanationWindow()).width).toBe(360);
  });

  it('T-EDS-DP4 문제 칸이 안 보이는 보기에서도 붙은 칸 왼쪽에 접어 연다', async () => {
    layout(0, 0);
    save({ docked: ['references'] });
    shell();
    expect((await explanationWindow()).left + 360).toBeLessThanOrEqual(531 - 8);
  });

  it('T-EDS-DP5 붙인 뒤 본문 배치가 한 프레임 늦게 넓어져도 그 폭에 맞춰 연다', async () => {
    let column = 145;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        const id = this.getAttribute('data-testid');
        const [x, w] =
          id === 'solve-problem'
            ? [224, column]
            : id === 'docked-stack'
              ? [531, 400]
              : [0, 0];
        return { x, left: x, right: x + w, width: w, height: 600 } as DOMRect;
      }
    );
    save({ docked: ['references'] });
    requestAnimationFrame(() => (column = 300));
    shell();
    const win = await explanationWindow();
    expect(win.width).toBe(284);
    expect(win.left).toBe(232);
  });
});

describe('T-EDS-LS 저장 배치 보존(PR #1040 리뷰)', () => {
  it('T-EDS-LS1 풀이 화면을 다녀와도 해설 창의 크게 보기·전체 화면 값이 남는다', () => {
    const at = { x: 20, y: 120, width: 700, height: 600 };
    const before = { x: 30, y: 130, width: 360, height: 420 };
    save({
      floating: { explanation: at },
      enlarged: { explanation: before },
      fullscreenId: 'explanation',
    });
    shell(true);
    expect(stored().enlarged).toEqual({ explanation: before });
    expect(stored().fullscreenId).toBe('explanation');
  });

  it('T-EDS-LS2 좁은 폭에서 연 화면을 넓혀도 넓은 화면 배치를 덮어쓰지 않는다', () => {
    save({ docked: ['references'] });
    const wide = localStorage.getItem('odk.solve.dock');
    resize(390);
    shell();
    resize(1024);
    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    expect(localStorage.getItem('odk.solve.dock')).toBe(wide);
    expect(stored('odk.solve.dock.phone').docked).toEqual([]);
  });
});

const turn = (value: number) =>
  act(() => {
    resize(value);
    window.dispatchEvent(new Event('resize'));
  });
const rail = (label: string) =>
  fireEvent.click(screen.getByRole('button', { name: new RegExp(label) }));
const memoAt = { x: 20, y: 120, width: 700, height: 600 };
const memoBefore = { x: 30, y: 130, width: 360, height: 420 };
/** 전체 화면·크게 보기는 떠 있는 창의 값이다. */
const wideLayout = {
  docked: ['references'],
  floating: { memo: memoAt },
  enlarged: { memo: memoBefore },
  fullscreenId: 'memo',
};
const expectWideKept = () => {
  const after = stored();
  expect(after.docked).toEqual(['references']);
  expect(after.enlarged).toEqual({ memo: memoBefore });
  expect(after.fullscreenId).toBe('memo');
  expect(Object.keys(after.floating).sort()).toEqual(['explanation', 'memo']);
};
const phoneLayout = { docked: ['memo'] };

describe('T-EDS-RT 태블릿을 돌려도 폭별 배치가 남는다(#1041 리뷰 B1)', () => {
  it('T-EDS-RT1 넓게 열고 좁혀 여닫아도 넓은 화면 배치는 그대로이고, 다시 넓히면 화면에 되살아난다', () => {
    save(wideLayout);
    shell(true);
    const wide = localStorage.getItem('odk.solve.dock');
    turn(768);
    rail('해설');
    expect(localStorage.getItem('odk.solve.dock')).toBe(wide);
    expect(stored('odk.solve.dock.phone').docked).toEqual(['explanation']);
    turn(1024);
    expect(screen.getByTestId('docked-stack')).toHaveTextContent(
      '참고자료 내용'
    );
    expect(localStorage.getItem('odk.solve.dock')).toBe(wide);
    rail('해설');
    expectWideKept();
  });

  it('T-EDS-RT2 좁게 열고 넓혀 여닫으면 넓은 화면 배치에 남고, 다시 좁히면 좁은 폭 배치가 되살아난다', () => {
    save(wideLayout);
    localStorage.setItem(
      'odk.solve.dock.phone',
      JSON.stringify({ floating: {}, fullscreenId: null, ...phoneLayout })
    );
    resize(768);
    shell(true);
    const wide = localStorage.getItem('odk.solve.dock');
    turn(1024);
    expect(screen.getByTestId('docked-stack')).toHaveTextContent(
      '참고자료 내용'
    );
    expect(localStorage.getItem('odk.solve.dock')).toBe(wide);
    rail('해설');
    expectWideKept();
    const changed = localStorage.getItem('odk.solve.dock');
    turn(768);
    rail('참고자료');
    expect(localStorage.getItem('odk.solve.dock')).toBe(changed);
    expect(stored('odk.solve.dock.phone').docked).toEqual(['references']);
  });

  it('T-EDS-RT3 resize 알림 없이 폭만 좁아져도 넓은 화면 칸에는 쓰지 않는다', () => {
    save({ docked: ['references'] });
    shell(true);
    const wide = localStorage.getItem('odk.solve.dock');
    resize(768);
    rail('해설');
    expect(localStorage.getItem('odk.solve.dock')).toBe(wide);
  });
});

describe('T-EDS-WT 재는 동안 여는 창(#1041 리뷰)', () => {
  it('T-EDS-WT1 두 프레임을 기다리는 사이 해설을 직접 열어도 떠 있던 창을 잃지 않는다', async () => {
    layout(300);
    save({
      docked: ['memo'],
      floating: { references: { x: 20, y: 90, width: 360, height: 420 } },
    });
    shell();
    rail('해설');
    await act(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(() => done()))
          )
        )
    );
    expect(screen.getByTestId('floating-references')).toBeInTheDocument();
    expect(Object.keys(stored().floating).sort()).toEqual([
      'explanation',
      'references',
    ]);
  });
});
