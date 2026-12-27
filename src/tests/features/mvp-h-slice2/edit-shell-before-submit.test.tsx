import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

const panels = [
  { id: 'explanation', label: '해설', content: <div>해설 내용</div> },
];

/** 제출 뒤 풀이노트: 해설 창을 화면이 스스로 연다. */
const note = () =>
  renderWithQuery(
    <EditShell
      rail={{ screen: 'solve' }}
      extraPanels={panels}
      initialFloating="explanation"
    >
      풀이
    </EditShell>
  );
/** 제출 전 풀이. */
const solve = () =>
  renderWithQuery(
    <EditShell
      rail={{ screen: 'solve' }}
      extraPanels={panels}
      coverSheet
    >
      문제
    </EditShell>
  );

const explanation = () =>
  screen.queryByTestId('floating-explanation') ??
  screen.queryByTestId('docked-explanation');
const windowAt = { x: 20, y: 120, width: 360, height: 480 };
const save = (key: string, layout: object) =>
  localStorage.setItem(
    key,
    JSON.stringify({ docked: [], floating: {}, fullscreenId: null, ...layout })
  );
const width = window.innerWidth;
const phone = () =>
  Object.defineProperty(window, 'innerWidth', {
    value: 390,
    configurable: true,
  });

afterEach(() => {
  localStorage.clear();
  Object.defineProperty(window, 'innerWidth', {
    value: width,
    configurable: true,
  });
});

describe('T-EDS-BS 제출 전 화면은 남은 해설 창을 되살리지 않는다(day.solnote N2 는 유지)', () => {
  it.each([
    ['1024', () => {}],
    ['390', phone],
  ])(
    'T-EDS-BS1 %s: 풀이노트가 스스로 연 해설 창은 다음 문제 풀이에 뜨지 않는다',
    (_width, resize) => {
      resize();
      const first = note();
      expect(explanation()).toBeInTheDocument();
      first.unmount();
      solve();
      expect(explanation()).toBeNull();
    }
  );

  it.each([
    ['떠 있는 창', { floating: { explanation: windowAt } }],
    ['붙인 창', { docked: ['explanation'] }],
  ])(
    'T-EDS-BS2 이미 저장된 해설 %s 은 안 뜨고, 학생이 연 개념노트 창은 그 자리에 뜬다',
    (_kind, layout) => {
      const floating = {
        ...('floating' in layout ? layout.floating : {}),
        'concept-note': { ...windowAt, x: 200 },
      };
      save('odk.solve.dock', { ...layout, floating });
      solve();
      expect(explanation()).toBeNull();
      expect(screen.getByTestId('floating-concept-note').style.left).toBe(
        '200px'
      );
    }
  );

  it('T-EDS-BS3 풀이 화면을 다녀와도 풀이노트의 해설 창은 다시 열린다(개념노트를 함께 열어 둔 학생)', () => {
    save('odk.solve.dock', {
      floating: { explanation: windowAt, 'concept-note': windowAt },
    });
    solve().unmount();
    note();
    expect(screen.getByTestId('floating-explanation')).toBeInTheDocument();
    expect(screen.getByTestId('floating-concept-note')).toBeInTheDocument();
  });

  it('T-EDS-BS4 거절: 학생이 풀이 화면에서 직접 연 해설 창을 닫으면 옛 값을 되살려 남기지 않는다', () => {
    save('odk.solve.dock', { floating: { explanation: windowAt } });
    solve();
    fireEvent.click(screen.getByTestId('edit-rail-explanation'));
    expect(explanation()).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('edit-panel-close-explanation'));
    expect(localStorage.getItem('odk.solve.dock')).not.toContain('explanation');
  });
});
