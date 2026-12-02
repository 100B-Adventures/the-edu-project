import type { UnitNoteNode } from '@/entities/unit-note';
import { renderWithProviders } from '@/tests/utils';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PinBar } from './pin-bar';

const received = vi.hoisted(() => ({ avatarUrl: null as string | null }));
vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useTodayReceivedQuery: () => ({
    data: [
      {
        id: 'PIN:1',
        kind: 'PIN_NOTE',
        title: '노트',
        from: {
          kind: 'TEACHER',
          name: '선생님',
          avatarUrl: received.avatarUrl,
        },
        link: { type: 'NOTE_VIEW' },
      },
    ],
  }),
}));

const node = (
  nodeId: number,
  name: string,
  openPins: number
): UnitNoteNode => ({
  nodeId,
  parentId: null,
  subject: 'ALGEBRA',
  unit: 'U',
  displayName: name,
  depth: 2,
  pageCount: 1,
  penPageCount: 1,
  uploadPageCount: 0,
  teachingNoteCount: 0,
  relatedProblemCount: 0,
  masteryScore: 0,
  hintFreeSolveCount: 0,
  leafLevel: 'LIT',
  lastPageAt: null,
  openPins,
  coverPage: null,
});

describe('NL4 핀 띠', () => {
  it('T-PINBAR-1 고칠 핀이 가장 많은 단원 하나를 노트 제목·핀 수로 보이고 그 노트 보기로 링크한다', () => {
    renderWithProviders(
      <PinBar nodes={[node(1, '지수', 1), node(2, '로그', 3)]} />
    );
    const link = screen.getByTestId('notes-pin-bar');
    expect(link).toHaveAttribute('href', '/dashboard/student/unit-notes/2');
    expect(link).toHaveTextContent('로그');
    expect(screen.getByTestId('notes-pin-count')).toHaveTextContent('핀 3');
  });

  it('T-PINBAR-2 거절: 남은 핀이 없으면 띠를 그리지 않는다', () => {
    const { container } = renderWithProviders(
      <PinBar nodes={[node(1, '지수', 0)]} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('T-PINBAR-3 선생님 사진이 있으면 사진을, 없으면 핀 아이콘 원을 그린다(시안 notes.html:156)', () => {
    received.avatarUrl = 'https://img.example/t.png';
    const { container } = renderWithProviders(
      <PinBar nodes={[node(2, '로그', 3)]} />
    );
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      'https://img.example/t.png'
    );
    received.avatarUrl = null;
  });
});
