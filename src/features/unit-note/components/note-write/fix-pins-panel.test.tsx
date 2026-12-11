import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { FixPinsPanel } from './fix-pins-panel';

const state = vi.hoisted(() => ({
  pins: [] as {
    id: number;
    body: string;
    status: string;
    authorKind: string;
  }[],
}));
vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNotePins: () => ({ data: state.pins }),
}));
vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useRenameUnitNote: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUnitNoteDetailQuery: () => ({
    data: {
      detail: {
        pages: [{ pageId: 7, position: 1, viewUrl: 'https://img/7.png' }],
      },
    },
  }),
}));

describe('고칠 핀 참조', () => {
  it('T-FIXPIN-1 안 고친 핀이 없으면 그리지 않는다', () => {
    state.pins = [
      { id: 1, body: '끝', status: 'RESOLVED', authorKind: 'TEACHER' },
    ];
    const { container } = render(
      <FixPinsPanel
        nodeId={1}
        pageId={7}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('T-FIXPIN-2 넓은 화면은 원래 노트 그림과 번호·핀 글을 같이 보인다', async () => {
    Object.defineProperty(window, 'innerWidth', {
      value: 1440,
      configurable: true,
    });
    state.pins = [
      { id: 1, body: '극한 기호', status: 'OPEN', authorKind: 'TEACHER' },
      { id: 2, body: 'AI 한 줄', status: 'OPEN', authorKind: 'AI' },
    ];
    render(
      <FixPinsPanel
        nodeId={1}
        pageId={7}
      />
    );
    expect(await screen.findByTestId('fix-pins-image')).toBeTruthy();
    expect(screen.getByText('극한 기호')).toBeTruthy();
    expect(screen.getByRole('button', { name: /고칠 핀 2/ })).toBeTruthy();
  });

  it('T-FIXPIN-3 390 에서는 접혀 있고 눌러야 펼쳐진다', async () => {
    Object.defineProperty(window, 'innerWidth', {
      value: 390,
      configurable: true,
    });
    state.pins = [
      { id: 1, body: '극한 기호', status: 'OPEN', authorKind: 'TEACHER' },
    ];
    render(
      <FixPinsPanel
        nodeId={1}
        pageId={7}
      />
    );
    const toggle = screen.getByRole('button', { name: /고칠 핀 1/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('극한 기호')).toBeNull();
    toggle.click();
    expect(await screen.findByText('극한 기호')).toBeTruthy();
  });

  it('T-FIXPIN-4 번호 있는 선생님 핀이 학생 본인 핀보다 앞에 나온다', async () => {
    Object.defineProperty(window, 'innerWidth', {
      value: 1440,
      configurable: true,
    });
    state.pins = [
      { id: 1, body: '내 핀', status: 'OPEN', authorKind: 'STUDENT' },
      { id: 2, body: '선생님 핀', status: 'OPEN', authorKind: 'TEACHER' },
    ];
    render(
      <FixPinsPanel
        nodeId={1}
        pageId={7}
      />
    );
    const items = await screen.findAllByRole('listitem');
    expect(items[0]?.textContent).toContain('선생님 핀');
  });
});
