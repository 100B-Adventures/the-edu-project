import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { sheetClass } from '@/features/edit-shell/model/sheet-class';
import { SolvePaperPartner } from '@/features/open-challenge/components/solve/solve-paper-partner';
import { ImportStatusDialog } from '@/features/review/components/review-import-status';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

const EXPLANATION = [
  { id: 'explanation', label: '해설', content: <div>해설 내용</div> },
];

// 제출 전 화면은 남은 해설 창을 되살리지 않는다(T-EDS-BS). 시트 모양은 학생이 여는 참고자료 창으로 본다.
const REFERENCES = [
  { id: 'references', label: '참고자료', content: <div>참고자료 내용</div> },
];

const dockReferences = () =>
  localStorage.setItem(
    'odk.solve.dock',
    JSON.stringify({
      docked: ['references'],
      floating: {},
      fullscreenId: null,
    })
  );

const setViewport = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', {
    value: width,
    configurable: true,
  });
  Object.defineProperty(window, 'innerHeight', {
    value: height,
    configurable: true,
  });
};

beforeEach(() => localStorage.clear());
afterEach(() => setViewport(1024, 768));

describe('D26 풀이 창(시안 v3.1.13)', () => {
  it('D26-1 제출 전 1023 이하 시트는 도구 막대까지 덮는 56vh 바닥 시트이고 끌개·점 표시가 있다', () => {
    dockReferences();
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={REFERENCES}
        coverSheet
      >
        필기
      </EditShell>
    );
    const sheet = screen.getByTestId('docked-references');
    expect(sheet.className).toContain('max-shell:bottom-0!');
    expect(sheet.className).toContain('max-shell:right-0!');
    expect(sheet.className).toContain('max-shell:h-[56dvh]');
    expect(sheet.className).not.toContain('--edit-bar-h');
    // 끌개 막대는 끌어 닫을 수 있게 실제 요소다(3.1.12).
    const handle = screen.getByTestId('sheet-handle-references');
    expect(sheet.contains(handle)).toBe(true);
    expect(handle.className).toContain('w-10');
    expect(screen.getByTestId('docked-head-references')).toHaveTextContent('⠿');
    expect(
      screen.getByTestId('docked-head-references').className
    ).not.toContain('pr-18');
  });

  it('D26-2 1024 이상에서 연 창은 시안 크기(개념노트 440×392)이고 맨 앞 창 머리에 주황 밑줄이 있다', async () => {
    setViewport(1440, 900);
    const user = userEvent.setup();
    renderWithQuery(<EditShell rail={{ screen: 'solve' }}>필기</EditShell>);
    await user.click(screen.getByTestId('edit-rail-concept-note'));
    const panel = screen.getByTestId('floating-concept-note');
    expect(panel.style.width).toBe('440px');
    expect(panel.style.height).toBe('392px');
    expect(panel.style.left).toBe('880px');
    expect(panel.style.top).toBe('84px');
    expect(
      screen.getByTestId('floating-head-concept-note').className
    ).toContain('border-orange-9');
  });

  it('D26-3 짝 문제 아래에 안내 상자 없이 필기 자리만 있고, 누르면 그 문제로 간다', () => {
    render(
      <SolvePaperPartner
        partner={
          {
            id: 4168,
            questionNumber: 7,
            points: 3,
            subject: '수학',
            topic: '미분',
            questionText: '짝 문제 본문',
            questionImageUrl: null,
            choices: [],
          } as never
        }
        search=""
      />
    );
    expect(screen.queryByText(/그 문제 화면에서 써요/)).toBeNull();
    const link = screen.getByRole('link', { name: '7번 풀러 가기' });
    expect(link).toHaveAttribute('href', '/open-challenge/4168');
    // 필기 자리를 누르거나 펜을 대는 것으로는 넘어가지 않는다. 보이는 단추만 링크다.
    expect(link).toHaveTextContent('7번 풀러 가기');
    expect(link.className).not.toContain('flex-1');
  });

  it('D26-4 이미 넣은 문제는 창으로 알리고 1023 이하는 아래 시트다', () => {
    render(
      <ImportStatusDialog
        status={{
          kind: 'dup',
          label: '교재에서 고른 문제',
          message: '이미 넣은 문제예요',
        }}
        onClose={() => undefined}
      />
    );
    const dialog = screen.getByTestId('review-import-status');
    expect(dialog).toHaveTextContent('이미 넣은 문제예요');
    expect(dialog.className).toContain('max-shell:bottom-0');
  });

  it('D26-5 1023 이하에서 지난번에 열어 둔 창은 접은 채 도구 막대 위에 앉는다(제출 단추를 덮지 않는다)', () => {
    setViewport(390, 844);
    dockReferences();
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={REFERENCES}
        coverSheet
      >
        필기
      </EditShell>
    );
    const sheet = screen.getByTestId('docked-references');
    expect(sheet.className).toContain('--edit-bar-h');
    expect(sheet.className).not.toContain('max-shell:bottom-0!');
  });

  it('D26-6 전체 화면에서는 시트가 떠 있는 도구 막대 위에 앉는다', () => {
    const full = sheetClass({
      panelId: 'ai-ask',
      coverBar: true,
      full: true,
      collapsed: false,
      enlarged: false,
    });
    expect(full).toContain('--edit-bar-h');
    expect(full).toContain('1.5rem');
    expect(full).not.toContain('max-shell:bottom-0!');
  });

  it('D26-7 휴대폰에서 자동으로 접은 상태는 저장하지 않아 풀이노트의 해설 시트는 펼친 채 열린다', async () => {
    setViewport(390, 844);
    const user = userEvent.setup();
    const solNote = () =>
      renderWithQuery(
        <EditShell
          rail={{ screen: 'solve' }}
          extraPanels={[...EXPLANATION, ...REFERENCES]}
          initialFloating="explanation"
        >
          풀이노트
        </EditShell>
      );
    const solve = () =>
      renderWithQuery(
        <EditShell
          rail={{ screen: 'solve' }}
          extraPanels={[...EXPLANATION, ...REFERENCES]}
          coverSheet
        >
          필기
        </EditShell>
      );
    const savedCollapsed = () =>
      // 390 의 배치는 휴대폰 칸에 남는다(#942: 좁은 폭의 닫기가 넓은 화면 배치를 지우지 않게 나눔).
      JSON.parse(localStorage.getItem('odk.solve.dock.phone') ?? '{}')
        .collapsed ?? [];
    const bodyHidden = (text = '해설 내용') =>
      screen.getByText(text).closest('.hidden') !== null;

    const first = solNote();
    expect(bodyHidden()).toBe(false);
    first.unmount();
    // 학생이 참고자료 창도 열어 둔 상태
    localStorage.setItem(
      'odk.solve.dock.phone',
      JSON.stringify({
        docked: ['explanation', 'references'],
        floating: {},
        fullscreenId: null,
      })
    );

    const next = solve();
    expect(screen.queryByTestId('docked-explanation')).toBeNull();
    expect(bodyHidden('참고자료 내용')).toBe(true);
    expect(savedCollapsed()).toEqual([]);
    next.unmount();

    const back = solNote();
    expect(bodyHidden()).toBe(false);
    back.unmount();

    // 사용자가 편 뒤 직접 접은 것은 남는다
    solve();
    await user.click(screen.getByRole('button', { name: '참고자료 접기' }));
    expect(bodyHidden('참고자료 내용')).toBe(false);
    await user.click(screen.getByRole('button', { name: '참고자료 접기' }));
    expect(savedCollapsed()).toEqual(['references']);
  });
});
