import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PinPanel } from './note-viewer';

// AI 핀 상태·말풍선은 note-ai-pin.test.tsx 가 실제 부품으로 본다.
vi.mock('./note-ai-state', () => ({ useAiPinState: () => null }));
vi.mock('./note-ai-comment', () => ({
  NoteAiComment: () => null,
  useAiCommentCount: () => 0,
}));
vi.mock('./linked-concepts', () => ({ LinkedConcepts: () => null }));
vi.mock('./latest-version', () => ({ LatestVersion: () => null }));
vi.mock('./material-panel', () => ({ MaterialPanel: () => null }));
vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNotePins: () => ({
    data: [
      {
        id: 1,
        body: '극한 기호',
        status: 'OPEN',
        authorKind: 'TEACHER',
        versionNo: 1,
      },
      {
        id: 2,
        body: '끝난 핀',
        status: 'RESOLVED',
        authorKind: 'TEACHER',
        versionNo: 1,
      },
    ],
  }),
  useNotePinMutations: () => ({
    add: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn() },
  }),
}));

describe('PinPanel 핀 고치기(D-c)', () => {
  it('T-PIN-FIX-1 안 고친 핀 수만큼 "핀 N개 고치기" 링크가 쓰기 화면으로 이어진다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PinPanel
          pageId={9}
          scope="student"
          fixHref="/dashboard/student/unit-notes/3/write?pageId=9"
        />
      </QueryClientProvider>
    );
    expect(screen.getByRole('link', { name: '핀 1개 고치기' })).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes/3/write?pageId=9'
    );
  });

  it('T-PIN-FIX-2 거절: fixHref 가 없는 선생님 화면에는 고치기 링크가 없다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PinPanel
          pageId={9}
          scope="teacher"
        />
      </QueryClientProvider>
    );
    expect(screen.queryByRole('link', { name: /고치기/ })).toBeNull();
  });
});
