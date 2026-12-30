import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

const panels = [
  { id: 'explanation', label: '해설', content: <div>해설 내용</div> },
];
const render = (beforeSubmit = false) =>
  renderWithQuery(
    <EditShell
      rail={{ screen: 'solve' }}
      extraPanels={panels}
      {...(beforeSubmit
        ? { coverSheet: true }
        : { initialFloating: 'explanation' })}
    >
      풀이
    </EditShell>
  );

const windowAt = { x: 200, y: 130, width: 440, height: 392 };
const save = (layout: object) =>
  localStorage.setItem(
    'odk.solve.dock',
    JSON.stringify({ docked: [], floating: {}, fullscreenId: null, ...layout })
  );
const stored = (key = 'odk.solve.dock') =>
  JSON.parse(localStorage.getItem(key) ?? '{}');
const inFront = (panelId: string) =>
  screen
    .getByTestId(`floating-head-${panelId}`)
    .className.includes('border-orange-9');
const width = window.innerWidth;

afterEach(() => {
  localStorage.clear();
  Object.defineProperty(window, 'innerWidth', {
    value: width,
    configurable: true,
  });
});

describe('T-EDS-NA 풀이노트의 해설 자동 열림(day.solnote N2·C6)', () => {
  it('T-EDS-NA1 1024: 개념노트가 떠 있어도 해설이 열리고, 학생이 연 창이 앞이며 그 자리는 그대로다', () => {
    save({ floating: { 'concept-note': windowAt } });
    render();
    expect(screen.getByTestId('floating-explanation')).toBeInTheDocument();
    expect(inFront('concept-note')).toBe(true);
    expect(inFront('explanation')).toBe(false);
    expect(stored().floating['concept-note']).toEqual(windowAt);
  });

  it('T-EDS-NA2 390: 저장된 개념노트 대신 해설 시트 한 장이 보이고 넓은 화면 배치는 남는다', () => {
    Object.defineProperty(window, 'innerWidth', {
      value: 390,
      configurable: true,
    });
    save({ floating: { 'concept-note': windowAt } });
    const wide = localStorage.getItem('odk.solve.dock');
    render();
    expect(screen.getByTestId('docked-explanation')).toBeInTheDocument();
    expect(screen.queryByTestId('floating-concept-note')).toBeNull();
    expect(localStorage.getItem('odk.solve.dock')).toBe(wide);
  });

  it('T-EDS-NA3 거절: 해설이 저장돼 있으면 그 자리·크기·접힘을 그대로 쓴다', () => {
    save({
      floating: { explanation: windowAt },
      collapsed: ['explanation'],
    });
    render();
    expect(stored().floating.explanation).toEqual(windowAt);
    expect(stored().collapsed).toEqual(['explanation']);
  });

  it('T-EDS-NA4 풀이 화면을 다녀와도 학생이 연 창이 해설 앞에 온다', () => {
    save({
      floating: { explanation: windowAt, 'concept-note': windowAt },
    });
    render(true).unmount();
    render();
    expect(inFront('concept-note')).toBe(true);
  });
});
