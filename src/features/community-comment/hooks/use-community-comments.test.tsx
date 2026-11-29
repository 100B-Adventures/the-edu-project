import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type {
  CommunityComment,
  CommunityCommentThread,
} from '../model/community-comment.dto';
import {
  communityCommentKeys,
  useCommunityComments,
  useSetCommunityCommentVisibility,
  useSetCommunityCommentsEnabled,
  useUpdateCommunityComment,
} from './use-community-comments';

const repo = vi.hoisted(() => ({
  list: vi.fn(),
  update: vi.fn(),
  setVisibility: vi.fn(),
  setCommentsEnabled: vi.fn(),
}));

vi.mock('../api/community-comment.repository', () => ({
  communityCommentRepository: repo,
}));

const NOTE = 7;

const comment = (over: Partial<CommunityComment> = {}): CommunityComment => ({
  id: 11,
  publicNoteId: NOTE,
  parentCommentId: null,
  authorNickname: '학생',
  authorRole: 'STUDENT',
  content: '처음 글',
  createdAt: '2026-11-30T00:00:00',
  updatedAt: null,
  deleted: false,
  canEdit: true,
  canDelete: true,
  canHide: true,
  hiddenByOwner: false,
  mine: true,
  safetyTarget: null,
  ...over,
});

const thread = (
  over: Partial<CommunityCommentThread> = {}
): CommunityCommentThread => ({
  publicNoteId: NOTE,
  commentsEnabled: true,
  canManageComments: true,
  canWrite: true,
  comments: [comment()],
  ...over,
});

const setup = (initial: CommunityCommentThread) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(communityCommentKeys.detail(NOTE), initial);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const read = () =>
    client.getQueryData<CommunityCommentThread>(
      communityCommentKeys.detail(NOTE)
    );
  return { client, wrapper, read };
};

describe('공개 노트 댓글 캐시 갱신', () => {
  it('T-FR57-HOOK-1 댓글 수정 성공 시 서버가 돌려준 댓글로 캐시를 바꾼다', async () => {
    const { wrapper, read } = setup(thread());
    repo.update.mockResolvedValue(
      comment({ content: '고친 글', updatedAt: '2026-11-30T01:00:00' })
    );
    const { result } = renderHook(() => useUpdateCommunityComment(NOTE), {
      wrapper,
    });
    await act(() =>
      result.current.mutateAsync({ commentId: 11, content: '고친 글' })
    );
    expect(read()?.comments[0]).toMatchObject({
      content: '고친 글',
      hiddenByOwner: false,
    });
  });

  it('T-FR57-HOOK-2 숨김 성공 시 응답 본문 없이도 그 댓글만 숨김으로 표시한다', async () => {
    const { wrapper, read } = setup(
      thread({ comments: [comment(), comment({ id: 12 })] })
    );
    repo.setVisibility.mockResolvedValue(undefined);
    const { result } = renderHook(
      () => useSetCommunityCommentVisibility(NOTE),
      { wrapper }
    );
    await act(() =>
      result.current.mutateAsync({ commentId: 11, hidden: true })
    );
    expect(read()?.comments.map((c) => [c.id, c.hiddenByOwner])).toEqual([
      [11, true],
      [12, false],
    ]);
  });

  it('T-FR57-HOOK-3 댓글 받기를 다시 켜면 서버에서 다시 읽어 작성 가능 여부를 갱신한다', async () => {
    const { wrapper, read } = setup(
      thread({ commentsEnabled: false, canWrite: false })
    );
    repo.setCommentsEnabled.mockResolvedValue({
      publicNoteId: NOTE,
      commentsEnabled: true,
    });
    repo.list.mockResolvedValueOnce(
      thread({ commentsEnabled: false, canWrite: false })
    );
    // 화면처럼 댓글 목록을 보고 있는 상태에서 설정을 바꾼다.
    const { result } = renderHook(
      () => ({
        thread: useCommunityComments(NOTE),
        toggle: useSetCommunityCommentsEnabled(NOTE),
      }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.thread.isFetching).toBe(false));
    repo.list.mockResolvedValue(
      thread({ commentsEnabled: true, canWrite: true })
    );
    await act(() => result.current.toggle.mutateAsync(true));
    await waitFor(() => expect(read()?.canWrite).toBe(true));
    expect(read()?.commentsEnabled).toBe(true);
  });
});
