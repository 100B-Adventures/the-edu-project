import type { ReactNode } from 'react';

import { renderWithProviders } from '@/tests/utils';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { NoteWritePage } from './note-write-page';

const mocks = vi.hoisted(() => ({
  saveVersion: vi.fn(),
}));

vi.mock('@/features/concept-note-comment', () => ({
  ConceptNoteCommentContainer: (props: Record<string, number>) => (
    <div data-testid="concept-note-comment-props">{JSON.stringify(props)}</div>
  ),
}));

vi.mock('@/features/edit-shell/components/edit-shell', () => ({
  EditShell: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@/features/schedule/api/schedule-api', () => ({
  scheduleApi: { createActivitySession: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: { saveVersion: mocks.saveVersion },
}));

vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  saveNoteDraft: vi.fn(),
}));

vi.mock('@/shared/components/drawing', () => ({
  SolutionDrawingPad: ({
    onStrokesChange,
  }: {
    onStrokesChange: (strokes: Array<{ id: string; points: never[] }>) => void;
  }) => (
    <button
      type="button"
      onClick={() => onStrokesChange([{ id: 'stroke-1', points: [] }])}
    >
      시험 획 추가
    </button>
  ),
}));

describe('S10 실제 unit-note version caller', () => {
  it('S10-VERSION-1 저장 응답 id를 keyword-map과 AI 코멘트의 versionId로 전달한다', async () => {
    mocks.saveVersion.mockResolvedValue({ id: 930050, versionNo: 2 });
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );

    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    await user.click(screen.getByRole('button', { name: '새 판 저장' }));

    expect(
      await screen.findByRole('link', { name: '이 판의 개념 후보 확인' })
    ).toHaveAttribute(
      'href',
      '/learning/keyword-map?pageId=91&versionId=930050'
    );
    expect(screen.getByTestId('concept-note-comment-props')).toHaveTextContent(
      '{"pageId":91,"versionId":930050}'
    );
    expect(screen.getByText('판 2 저장됨')).toBeVisible();
  });
});
