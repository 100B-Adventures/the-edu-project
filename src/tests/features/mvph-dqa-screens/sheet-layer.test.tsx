import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { sheetClass } from '@/features/edit-shell/model/sheet-class';
import { PenOptionsPopover } from '@/shared/components/drawing/ui/pen-options-popover';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

const css = readFileSync(
  resolve(process.cwd(), 'src/styles/globals.css'),
  'utf8'
);
const layer = (name: string) =>
  Number(css.match(new RegExp(`--z-layer-${name}: (\\d+);`))?.[1]);
const sheet = (panelId: string, coverBar: boolean) =>
  sheetClass({
    panelId,
    coverBar,
    full: false,
    collapsed: false,
    enlarged: false,
  });

describe('mvph 디자인 QA N1: 도구 막대의 펜 창과 바닥 시트의 겹침 순서', () => {
  afterEach(cleanup);

  it('층 값은 시트 < 도구 창 < 확인 창(모달) 순서다', () => {
    expect(layer('sheet')).toBeLessThan(layer('popup'));
    expect(layer('popup')).toBeLessThan(layer('dialog'));
    expect(sheet('explanation', true)).toContain('z-(--z-layer-sheet)');
  });

  it('펜 창은 도구 창 층을 쓰고, 펜 창이 열리면 그것을 담은 막대도 같은 층으로 올라온다', () => {
    render(
      <PenOptionsPopover
        color="#000"
        size={3}
        onColor={() => {}}
        onSize={() => {}}
        fingerWrite
        onFingerWrite={() => {}}
      />
    );
    const popover = screen.getByRole('group', { name: '펜 색과 굵기' });
    expect(popover.className).toContain('z-(--z-layer-popup)');
    expect(popover).toHaveAttribute('data-toolbar-popup');
    cleanup();
    renderWithQuery(<EditShell rail={{ screen: 'solve' }}>필기</EditShell>);
    expect(screen.getByTestId('edit-bottom-bar').className).toContain(
      'has-data-toolbar-popup:z-(--z-layer-popup)'
    );
  });
});

describe('mvph 디자인 QA N2: 제출 전 1023 이하 AI 질문 시트의 입력 줄', () => {
  it('바닥 시트 안에서 대화 칸은 시트 높이를 채워 입력 줄이 화면 안에 남는다', () => {
    const cls = sheet('ai-ask', true);
    expect(cls).toContain('[&_.ai-coach-panel]:max-shell:h-full');
    expect(cls).toContain('[&_.ai-coach-panel]:max-shell:max-h-full');
    expect(cls).toContain('[&_.ai-coach-panel]:max-shell:min-h-0');
    expect(sheet('ai-ask', false)).not.toContain('ai-coach-panel');
  });

  it('낮은 화면(667·키보드 500)에서도 AI 시트는 28rem 까지, 화면 − 6rem 을 넘지 않게 선다', () => {
    expect(sheet('ai-ask', true)).toContain(
      'max-shell:h-[min(max(56dvh,28rem),calc(100dvh-6rem))]'
    );
    // 거절: 다른 창과 844 높이의 시안 값(56dvh)은 그대로다
    expect(sheet('explanation', true)).toContain('max-shell:h-[56dvh]');
  });

  it('AI 코치 칸에 시트가 잡는 이름이 있다', () => {
    const source = readFileSync(
      resolve(
        process.cwd(),
        'src/features/open-challenge/components/solve/ai-coach-panel.tsx'
      ),
      'utf8'
    );
    expect(source).toMatch(/ai-coach-panel [^"]*h-112/);
  });
});

describe('mvph 디자인 QA N1 회귀 지킴', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 1024,
    });
  });

  it('거절: 시트가 막대를 덮는 동안 1023 이하에서는 막대를 올리지 않는다', () => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 390,
    });
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        coverSheet
        extraPanels={[
          { id: 'ai-ask', label: 'AI 질문', content: <div>대화</div> },
        ]}
      >
        필기
      </EditShell>
    );
    fireEvent.click(screen.getByTestId('edit-rail-ai-ask'));
    const classes = screen.getByTestId('edit-bottom-bar').className.split(' ');
    expect(classes).toContain(
      'shell:has-data-toolbar-popup:z-(--z-layer-popup)'
    );
    expect(classes).not.toContain('has-data-toolbar-popup:z-(--z-layer-popup)');
  });

  const read = (path: string) =>
    readFileSync(
      resolve(process.cwd(), 'src/features/unit-note', path),
      'utf8'
    );

  it('개념노트 막대도 펜 창이 열리면 도구 창 층이고, 직접 만든 가림창 둘은 그보다 위다', () => {
    const floating = read('components/odokgong/note-view-floating.tsx');
    expect(floating).toContain('has-data-toolbar-popup:z-(--z-layer-popup)');
    expect(floating).toContain('fixed inset-0 z-(--z-layer-dialog)');
    expect(read('components/odokgong/note-photo-zoom.tsx')).toContain(
      'fixed inset-0 z-(--z-layer-dialog)'
    );
  });
});

describe('UF-22 28: 덮는 시트가 열려 있어도 오른쪽 줄 단추를 누른다', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 1024,
    });
  });
  const wrapper = () => screen.getByTestId('edit-rrail').parentElement!;

  it('줄은 시트 층으로 올라오고, 시트 내용은 줄 폭만큼 비킨다', () => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 390,
    });
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        coverSheet
      >
        필기
      </EditShell>
    );
    // 거절: 시트가 없을 때는 올리지 않는다
    expect(wrapper().className).not.toContain('z-(--z-layer-sheet)');
    fireEvent.click(screen.getByTestId('edit-rail-concept-note'));
    expect(wrapper().className).toContain('max-shell:z-(--z-layer-sheet)');
    expect(screen.getByTestId('docked-concept-note').className).toContain(
      'max-shell:group-data-[rail=open]/shell:pr-18!'
    );
  });
});
