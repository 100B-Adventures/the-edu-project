import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { PAPER_FOCUS_KEY } from '@/shared/hooks/use-paper-focus';
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

const HEAD_BOTTOM = 133;
const BAR_TOP = 690;
const rect = (x: number, y: number, width: number, height: number) =>
  ({
    x,
    y,
    width,
    height,
    left: x,
    top: y,
    right: x + width,
    bottom: y + height,
    toJSON: () => ({}),
  }) as DOMRect;
const RECTS: Record<string, DOMRect> = {
  'edit-shell-header': rect(100, 13, 900, HEAD_BOTTOM - 13),
  'focus-strip': rect(300, 8, 400, 40),
  'edit-bottom-bar': rect(16, BAR_TOP, 990, 60),
  'solve-problem': rect(232, 140, 334, 540),
};
const setSize = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: height,
  });
};
const box = (panelId: string) => {
  const style = screen.getByTestId(`floating-${panelId}`).style;
  return { top: parseInt(style.top, 10), height: parseInt(style.height, 10) };
};
const open = () => {
  renderWithQuery(
    <EditShell
      rail={{ screen: 'solve' }}
      extraPanels={[
        { id: 'explanation', label: '해설', content: <div>해설 내용</div> },
      ]}
    >
      <div data-testid="solve-problem">문제</div>
    </EditShell>
  );
};
const rail = (panelId: string) =>
  fireEvent.click(screen.getByTestId(`edit-rail-${panelId}`));
const enterFull = () => fireEvent.click(screen.getByTestId('focus-strip-full'));

describe('떠 있는 창 머리는 전체 화면 머리줄 밑에 깔리지 않는다', () => {
  beforeEach(() => {
    setSize(1024, 768);
    // 전체 화면으로 들어가는 단추는 집중 위 띠에 있다.
    localStorage.setItem(PAPER_FOCUS_KEY, '1');
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        return (
          RECTS[this.getAttribute('data-testid') ?? ''] ?? rect(0, 0, 0, 0)
        );
      }
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const expectClear = (panelId: string) => {
    const { top, height } = box(panelId);
    expect(top).toBeGreaterThanOrEqual(HEAD_BOTTOM);
    expect(top + height).toBeLessThanOrEqual(BAR_TOP);
  };

  it('전체 화면에서 해설을 다시 열면 머리줄 아래·도구 막대 위에 뜬다', () => {
    open();
    enterFull();
    rail('explanation');
    expectClear('explanation');
  });

  it('창을 연 채 전체 화면에 들어가면 내려오고, 끄면 원래 자리(84)로 돌아간다', () => {
    open();
    rail('explanation');
    expect(box('explanation').top).toBe(84);
    enterFull();
    expectClear('explanation');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(box('explanation').top).toBe(84);
  });

  it('개념노트 창도 전체 화면에서 머리줄 아래에 뜬다', () => {
    open();
    enterFull();
    rail('concept-note');
    expectClear('concept-note');
  });

  it('거절: 전체 화면이 아니면 해설 창 자리는 84 그대로다', () => {
    localStorage.removeItem(PAPER_FOCUS_KEY);
    open();
    rail('explanation');
    expect(box('explanation').top).toBe(84);
  });
});
