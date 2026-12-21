import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

const dockExplanation = () =>
  localStorage.setItem(
    'odk.solve.dock',
    JSON.stringify({
      docked: ['explanation'],
      floating: {},
      fullscreenId: null,
    })
  );

const panels = [
  {
    id: 'explanation',
    label: '해설',
    title: '해설 · 7번 · 무료',
    content: <div>해설 내용</div>,
  },
];

describe('T-EDS-PH 390 해설 시트(회장 12-19 02:48, 재QA A1)', () => {
  it('풀이 화면은 시트가 아래 도구 줄 위에 올라오고(--edit-bar-h) 앱 하단 탭 높이를 쓰지 않는다', () => {
    dockExplanation();
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={panels}
      >
        필기
      </EditShell>
    );
    const sheet = screen.getByTestId('docked-explanation');
    expect(sheet.className).toContain('--edit-bar-h');
    expect(sheet.className).not.toContain('odok-tabbar-height');
    localStorage.removeItem('odk.solve.dock');
  });

  it('해설 시트의 최소 높이는 390 에서만 걸리고 접으면 풀린다(접으면 제목줄 높이만 쓴다)', () => {
    dockExplanation();
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={panels}
      >
        필기
      </EditShell>
    );
    const sheet = screen.getByTestId('docked-explanation');
    expect(sheet.className).toContain('max-shell:min-h-[29dvh]');
    expect(sheet.className).not.toMatch(/(^|\s)min-h-\[29dvh\]/);
    fireEvent.click(screen.getByRole('button', { name: '해설 접기' }));
    expect(screen.getByTestId('docked-explanation').className).not.toContain(
      'min-h-[29dvh]'
    );
    localStorage.removeItem('odk.solve.dock');
  });

  it('풀이 화면 시트 머리는 제목 한 줄(자르기)이고 휴대폰에서는 접기·닫기만 남긴다(시안 .wt)', () => {
    dockExplanation();
    renderWithQuery(
      <EditShell
        rail={{ screen: 'blank' }}
        extraPanels={panels}
      >
        필기
      </EditShell>
    );
    expect(screen.getByText('해설 · 7번 · 무료').className).toContain(
      'truncate'
    );
    expect(
      screen.getByRole('button', { name: '해설 창 떼기' }).className
    ).toContain('max-shell:hidden');
    expect(
      screen.getByRole('button', { name: '해설 크게' }).className
    ).toContain('max-shell:hidden');
    expect(
      screen.getByRole('button', { name: '해설 접기' }).className
    ).not.toContain('max-shell:hidden');
    localStorage.removeItem('odk.solve.dock');
  });

  it('도구 줄 높이를 모르는 다른 틀(노트)은 기존대로 하단 탭 위에 시트를 둔다', () => {
    dockExplanation();
    renderWithQuery(<EditShell extraPanels={panels}>필기</EditShell>);
    const sheet = screen.getByTestId('docked-explanation');
    expect(sheet.className).toContain('odok-tabbar-height');
    localStorage.removeItem('odk.solve.dock');
  });
});
