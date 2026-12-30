import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

const panels = [
  { id: 'explanation', label: '해설', content: <div>해설 내용</div> },
  { id: 'references', label: '참고자료', content: <div>자료 내용</div> },
];

/** 넓은 화면에서 붙인 참고자료 창과 문제 칸 위에 띄운 해설 창(스테이징 0e97589 재현값). */
const WIDE = {
  docked: ['references'],
  floating: { explanation: { x: 224, y: 84, width: 283, height: 420 } },
  fullscreenId: null,
  collapsed: [],
  enlarged: {},
};

const setWidth = (width: number) => {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: width,
  });
};

const resize = (width: number) =>
  act(async () => {
    setWidth(width);
    window.dispatchEvent(new Event('resize'));
  });

const windows = () =>
  screen
    .queryAllByTestId(/^(docked|floating)-(explanation|references)$/)
    .map((node) => node.dataset.testid);

const mount = (initialFloating?: string) =>
  renderWithQuery(
    <EditShell
      rail={{ screen: 'solve' }}
      extraPanels={panels}
      initialFloating={initialFloating}
    >
      필기
    </EditShell>
  );

const originalWidth = window.innerWidth;

beforeEach(() => localStorage.clear());
afterEach(() => setWidth(originalWidth));

describe('T-EDS-NI 1023 이하가 넓은 화면 배치를 이어받으면 아래 시트 한 장', () => {
  it.each([390, 768, 1023])(
    '%i 에서 새로 열면 맨 앞에 있던 해설만 시트로 뜬다',
    async (width) => {
      localStorage.setItem('odk.solve.dock', JSON.stringify(WIDE));
      setWidth(width);

      mount('explanation');

      await vi.waitFor(() => expect(windows()).toEqual(['docked-explanation']));
      expect(JSON.parse(localStorage.getItem('odk.solve.dock')!)).toEqual(WIDE);
    }
  );

  it('이미 휴대폰 칸에 떠 있는 창이 남은 기기도 시트 한 장으로 연다', async () => {
    localStorage.setItem('odk.solve.dock', JSON.stringify(WIDE));
    localStorage.setItem('odk.solve.dock.phone', JSON.stringify(WIDE));
    setWidth(390);

    mount('explanation');

    await vi.waitFor(() => expect(windows()).toEqual(['docked-explanation']));
  });

  it('새로고침 없이 폭만 줄여도 시트 한 장이고, 넓히면 넓은 배치가 돌아온다', async () => {
    localStorage.setItem('odk.solve.dock', JSON.stringify(WIDE));
    setWidth(1024);
    mount('explanation');
    await vi.waitFor(() =>
      expect(windows()).toEqual(['docked-references', 'floating-explanation'])
    );

    await resize(390);
    expect(windows()).toEqual(['docked-explanation']);

    await resize(1024);
    expect(windows()).toEqual(['docked-references', 'floating-explanation']);
  });

  it('떠 있는 창이 없으면 마지막에 붙인 창을 남긴다', async () => {
    localStorage.setItem(
      'odk.solve.dock',
      JSON.stringify({
        ...WIDE,
        docked: ['explanation', 'references'],
        floating: {},
      })
    );
    setWidth(390);

    mount();

    await vi.waitFor(() => expect(windows()).toEqual(['docked-references']));
  });
});
