import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MaterialPanel } from './material-panel';

const refs = vi.hoisted(() => ({
  data: [] as {
    id: number;
    kind: string;
    title: string;
    anchor: string | null;
  }[],
}));
vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNoteReferences: () => ({ query: { data: refs.data } }),
}));

const detail = (layers: number) =>
  ({
    nodeId: 16,
    pages: [],
    relatedProblems: [],
    teachingLayers: Array.from({ length: layers }, (_, i) => ({
      teachingNoteId: i + 1,
      title: `수업 ${i + 1}`,
      summary: '요약',
      taughtAt: null,
    })),
  }) as never;

describe('자료 패널', () => {
  it('T-MAT-1 자료가 0건이면 "자료 0" 대신 빈 상태 문구를 보인다', () => {
    refs.data = [];
    render(
      <MaterialPanel
        detail={detail(0)}
        pageId={1}
      />
    );
    expect(screen.queryByText('자료 0')).toBeNull();
    expect(screen.getByText(/붙이면 여기에 보여요/)).toBeTruthy();
  });

  it('T-MAT-2 전자책 쪽수와 수업 층을 함께 세어 보인다', () => {
    refs.data = [{ id: 1, kind: 'TEXTBOOK', title: '전자책', anchor: '107쪽' }];
    render(
      <MaterialPanel
        detail={detail(2)}
        pageId={1}
      />
    );
    expect(screen.getByRole('heading', { name: '자료 3' })).toBeTruthy();
    expect(screen.getByText('전자책 · 107쪽')).toBeTruthy();
  });

  it('T-MAT-3 스터디룸을 아는 수업 자료는 그 수업노트로 가는 링크이고, 모르면 글자만 보인다', () => {
    refs.data = [];
    const d = detail(2) as unknown as {
      teachingLayers: { studyRoomId?: number }[];
    };
    d.teachingLayers[0]!.studyRoomId = 760;
    render(
      <MaterialPanel
        detail={d as never}
        pageId={1}
      />
    );
    expect(
      screen.getByRole('link', { name: '수업 1' }).getAttribute('href')
    ).toBe('/study-rooms/760/note/1');
    expect(screen.queryByRole('link', { name: '수업 2' })).toBeNull();
  });
});
