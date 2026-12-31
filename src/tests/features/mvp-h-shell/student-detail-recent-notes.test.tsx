import type { ReactNode } from 'react';

import { RecentNotes } from '@/features/teaching-lesson/components/student-detail/recent-notes';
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
  kind: 'CONCEPT' as const,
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

  it('TS-N3 노트가 없으면 구획은 남고 빈 말을 보인다(t.tstudent R-S4)', () => {
    render(
      <RecentNotes
        studentId={2787}
        notes={[]}
        attached={[]}
      />
    );
    expect(screen.getByText('이 학생이 아직 낸 노트가 없어요')).toBeTruthy();
    expect(screen.queryByTestId('recent-note-card')).toBeNull();
  });

  it('TS-N4 풀이 카드는 풀이 화면으로 가고 SOLUTION_NOTE 로 붙는다', () => {
    const onToggle = vi.fn();
    render(
      <RecentNotes
        studentId={2787}
        notes={[{ ...note(9), kind: 'SOLUTION', nodeId: null }]}
        attached={[]}
        onToggle={onToggle}
      />
    );
    expect(
      screen.getByTestId('recent-note-card-link').getAttribute('href')
    ).toBe('/dashboard/teacher/students/2787/solutions/9');
    fireEvent.click(screen.getByTestId('recent-note-attach'));
    expect(onToggle).toHaveBeenCalledWith({
      type: 'SOLUTION_NOTE',
      id: '9',
      label: '노트 9',
    });
  });

  it('TS-N5 5장부터 모두 보기 단추가 있고 누르면 전부 보인다', () => {
    render(
      <RecentNotes
        studentId={2787}
        notes={[1, 2, 3, 4, 5, 6].map(note)}
        attached={[]}
      />
    );
    fireEvent.click(
      screen.getByRole('button', { name: '최근 노트 6개 모두 보기' })
    );
    expect(screen.getAllByTestId('recent-note-card')).toHaveLength(6);
    expect(screen.queryByTestId('recent-note-more')).toBeNull();
  });

  it('"확인 전" 표시는 시안 .pn.no 색(먹색 글·테두리, 노란 바탕)이고 핀 수 표시는 그대로다', () => {
    render(
      <RecentNotes
        studentId={2787}
        notes={[{ ...note(2), unconfirmed: true }, note(1)]}
        attached={[]}
      />
    );
    const unseen = screen.getByText('확인 전').className;
    expect(unseen).toContain('bg-odok-unseen-bg');
    expect(unseen).toContain('border-gray-12');
    expect(screen.getByText('핀 1').className).toContain('border-orange-9');
  });
});
