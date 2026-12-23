import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NotePageList } from './note-page-list';
import { NoteStageFrame } from './note-stage-frame';
import { NoteFullToggle } from './note-viewer-header';

describe('디자인 QA 5eee69b 노트 공통 차이(시안 v3.1.13 note-view.html)', () => {
  it('쪽 목록 머리의 N쪽은 닫기 단추 옆 오른쪽에 붙는다', () => {
    render(
      <NotePageList
        pages={[{ pageId: 1, viewUrl: null }] as never}
        index={0}
        onSelect={vi.fn()}
        onClose={vi.fn()}
        ops={{ move: vi.fn() } as never}
      />
    );
    expect(screen.getByTestId('note-page-count').className).toContain(
      'ml-auto'
    );
    expect(screen.getByTestId('note-page-list-close').className).not.toContain(
      'ml-auto'
    );
  });

  it('둥근 단추 테두리는 옅은 선 토큰이다', () => {
    render(
      <NoteFullToggle
        full={false}
        onToggle={vi.fn()}
      />
    );
    expect(screen.getByTestId('note-full-toggle').className).toContain(
      'border-line-line1'
    );
  });

  it('전체 화면은 셸 밖에서도 단추색 #b8380f 를 쓰고 쓰기 종이를 가운데 좁게 편다', () => {
    render(
      <NoteStageFrame
        full
        focus={false}
        wide={false}
        onToggleFull={vi.fn()}
        header={null}
        body={<section data-testid="note-write-paper" />}
        floating={null}
      />
    );
    expect(screen.getByTestId('note-view-stage').className).toContain(
      '[--color-odok-cta:var(--odok-acc-deep)]'
    );
    expect(
      screen.getByTestId('note-write-paper').parentElement?.className
    ).toContain('[&_[data-testid=note-write-paper]]:w-[min(100%,');
  });
});
