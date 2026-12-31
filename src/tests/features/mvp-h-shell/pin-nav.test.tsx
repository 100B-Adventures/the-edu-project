import { RecentNotes } from '@/features/teaching-lesson/components/student-detail/student-detail-page';
import { PinnedPage } from '@/features/unit-note/components/odokgong/note-viewer';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ pins: [] as unknown[] }));

// AI 핀은 note-ai-pin.test.tsx 가 실제 부품으로 본다.
vi.mock('@/features/unit-note/components/odokgong/note-ai-pin', () => ({
  NoteAiPin: () => null,
}));
vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNotePins: () => ({ data: mocks.pins }),
  useNotePinMutations: () => ({
    add: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn(), isPending: false },
  }),
}));

const pin = (id: number, x: number) => ({
  id,
  versionNo: 1,
  x,
  y: 0.4,
  body: `핀 글 ${id}`,
  status: 'OPEN',
  authorKind: 'TEACHER',
  createdAt: '2026-12-02T10:00:00',
});

describe('핀 이동 결함 2건(회장 12-02)', () => {
  it('T-NAV1 최근 노트 카드 전체가 노트 뷰어로 가는 링크이고 44px 이상이다', () => {
    render(
      <RecentNotes
        studentId={2787}
        notes={[
          {
            noteId: 1,
            kind: 'CONCEPT' as const,
            nodeId: 7,
            title: '함수의 극한과 연속',
            at: '2026-12-01T10:00:00',
            unconfirmed: false,
            pinCount: 2,
            thumbnailUrl: null,
          },
        ]}
        attached={[]}
        onToggle={vi.fn()}
      />
    );
    const link = screen.getByTestId('recent-note-card-link');
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute(
      'href',
      '/dashboard/teacher/students/2787/notes/7'
    );
    expect(link.className).toContain('min-h-touch-min');
    expect(link).toHaveTextContent('핀 2');
    expect(link).toHaveTextContent('함수의 극한과 연속');
  });

  it('T-NAV2 pinId 로 들어오면 그 핀이 펼쳐지고 표식이 강조된다', () => {
    mocks.pins = [pin(30, 0.5), pin(31, 0.3)];
    render(
      <PinnedPage
        page={{ pageId: 4649, position: 1, viewUrl: null }}
        scope="student"
        initialPinId={31}
      />
    );
    expect(screen.getByTestId('pin-detail')).toHaveTextContent('핀 글 31');
    const marked = screen
      .getAllByTestId('pin-marker')
      .filter((marker) => marker.dataset.selected === 'true');
    expect(marked).toHaveLength(1);
    expect(marked[0]?.dataset.x).toBe('0.3');
  });

  it('T-NAV3 pinId 가 없으면 핀 글은 접혀 있다', () => {
    mocks.pins = [pin(30, 0.5)];
    render(
      <PinnedPage
        page={{ pageId: 4649, position: 1, viewUrl: null }}
        scope="student"
      />
    );
    expect(screen.queryByTestId('pin-detail')).toBeNull();
  });
});
