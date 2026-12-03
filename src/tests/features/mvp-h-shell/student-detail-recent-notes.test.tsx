import type { ReactNode } from 'react';

import { RecentNotes } from '@/features/teaching-lesson/components/student-detail/tstudent-sections';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a
      href={href}
      {...rest}
    >
      {children}
    </a>
  ),
}));

const note = (id: number) => ({
  noteId: id,
  nodeId: 100 + id,
  title: `노트 ${id}`,
  at: '2026-12-01T09:00:00',
  pinCount: id % 2,
  thumbnailUrl: null,
  unconfirmed: false,
});

describe('t.tstudent 최근 노트 카드 (시안 v3.25.3)', () => {
  afterEach(cleanup);

  it('TS-N1 카드 본문은 그 노트 주소로 이동하고, 한 줄에 4장만 그린다', () => {
    render(
      <RecentNotes
        studentId={2787}
        notes={[1, 2, 3, 4, 5].map(note)}
        attached={[]}
      />
    );
    expect(screen.getAllByTestId('recent-note-card')).toHaveLength(4);
    const first = screen.getAllByTestId('recent-note-card-link')[0];
    expect(first?.getAttribute('href')).toBe(
      '/dashboard/teacher/students/2787/notes/101'
    );
  });

  it('TS-N2 붙이기 버튼은 이동 없이 붙임 토글만 부른다', () => {
    const onToggle = vi.fn();
    render(
      <RecentNotes
        studentId={2787}
        notes={[note(1)]}
        attached={[]}
        onToggle={onToggle}
      />
    );
    fireEvent.click(
      screen.getByRole('button', { name: '피드백에 붙이기 노트 1' })
    );
    expect(onToggle).toHaveBeenCalledWith({
      type: 'NOTE_PAGE',
      id: '1',
      label: '노트 1',
    });
  });

  it('TS-N3 노트가 없으면 구획을 그리지 않는다(거절 경로)', () => {
    const { container } = render(
      <RecentNotes
        studentId={2787}
        notes={[]}
        attached={[]}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});
