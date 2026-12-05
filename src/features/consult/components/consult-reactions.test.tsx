import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { ConsultReactions } from './consult-reactions';

const mocks = vi.hoisted(() => ({
  status: 'unauthenticated' as 'authenticated' | 'unauthenticated',
  getReactions: vi.fn(),
  getComments: vi.fn(),
  setLike: vi.fn(),
  addComment: vi.fn(),
  deleteComment: vi.fn(),
  setCommentHidden: vi.fn(),
  report: vi.fn(),
}));

vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ status: mocks.status, member: null, error: null }),
}));
vi.mock('@/entities/consultation-lead', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/entities/consultation-lead')>()),
  repository: mocks,
}));

const comment = (over: object = {}) => ({
  commentId: 11,
  authorLabel: '연필깎이',
  staff: false,
  content: '첫 줄에 조건부터 옮겨 적으니까 덜 막혀요',
  createdAt: '2026-12-05T10:20:00',
  mine: false,
  canDelete: false,
  hidden: false,
  canHide: false,
  ...over,
});

const renderIt = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ConsultReactions caseId={501} />
    </QueryClientProvider>
  );

describe('공개 상담 글 반응 (D-149 · 시안 H6)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.status = 'unauthenticated';
    mocks.getReactions.mockResolvedValue({
      likeCount: 48,
      commentCount: 1,
      likedByMe: false,
      loggedIn: false,
    });
    mocks.getComments.mockResolvedValue([comment()]);
    mocks.setLike.mockResolvedValue({
      likeCount: 49,
      commentCount: 1,
      likedByMe: true,
      loggedIn: true,
    });
    mocks.addComment.mockResolvedValue(comment({ mine: true }));
    mocks.report.mockResolvedValue({ accepted: true, duplicate: false });
  });

  test('RX-01 비로그인은 수만 보이고 좋아요를 누르면 로그인 안내가 뜨며 서버를 부르지 않는다', async () => {
    renderIt();
    const like = await screen.findByRole('button', { name: /도움이 됐어요 48/ });
    fireEvent.click(like);
    expect(await screen.findByText('로그인하면 좋아요할 수 있어요')).toBeTruthy();
    expect(mocks.setLike).not.toHaveBeenCalled();
    expect(mocks.getReactions).toHaveBeenCalledWith(501, false);
  });

  test('RX-02 비로그인 댓글 입력칸은 없고 로그인 링크가 이 글로 돌아오는 주소를 품는다', async () => {
    renderIt();
    const link = await screen.findByRole('link', { name: /로그인하고 댓글 쓰기/ });
    expect(link.getAttribute('href')).toBe(
      `/login?redirect=${encodeURIComponent('/consult/501')}`
    );
    expect(screen.queryByLabelText('댓글 쓰기')).toBeNull();
  });

  test('RX-03 로그인하면 좋아요가 서버로 가고 누른 상태로 바뀐다', async () => {
    mocks.status = 'authenticated';
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: /도움이 됐어요 48/ }));
    await waitFor(() => expect(mocks.setLike).toHaveBeenCalledWith(501, true));
    expect(
      await screen.findByRole('button', { name: /도움이 됐어요 49/ })
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('RX-04 로그인하면 댓글을 쓰고 올리면 서버로 가며, 빈 댓글은 올릴 수 없다', async () => {
    mocks.status = 'authenticated';
    renderIt();
    const send = await screen.findByRole('button', { name: '올리기' });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('댓글 쓰기'), {
      target: { value: '저도 그래요' },
    });
    fireEvent.click(send);
    await waitFor(() =>
      expect(mocks.addComment).toHaveBeenCalledWith(501, '저도 그래요')
    );
  });

  test('RX-05 지우기는 내 댓글에만 보이고 누르면 그 댓글을 지운다', async () => {
    mocks.status = 'authenticated';
    mocks.getComments.mockResolvedValue([
      comment({ commentId: 21, mine: true, canDelete: true, content: '내 댓글' }),
      comment({ commentId: 22, content: '남의 댓글' }),
    ]);
    renderIt();
    const del = await screen.findByRole('button', { name: '내 댓글 지우기' });
    expect(screen.getAllByRole('button', { name: '내 댓글 지우기' })).toHaveLength(1);
    fireEvent.click(del);
    await waitFor(() => expect(mocks.deleteComment).toHaveBeenCalledWith(501, 21));
  });

  test('RX-06 신고는 사유를 골라야 보낼 수 있고 댓글 신고는 그 댓글 번호와 함께 간다', async () => {
    mocks.status = 'authenticated';
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: '댓글 신고' }));
    const submit = await screen.findByRole('button', { name: '신고하기' });
    expect(submit).toBeDisabled();
    fireEvent.click(screen.getByLabelText('광고·홍보예요'));
    fireEvent.click(submit);
    await waitFor(() =>
      expect(mocks.report).toHaveBeenCalledWith(501, {
        commentId: 11,
        reason: 'SPAM',
        detail: undefined,
      })
    );
  });

  test('RX-07 관리자에게는 숨기기가 보이고 숨김 상태가 표시된다', async () => {
    mocks.status = 'authenticated';
    mocks.getComments.mockResolvedValue([
      comment({ canHide: true, hidden: true }),
    ]);
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: '숨김 풀기' }));
    await waitFor(() =>
      expect(mocks.setCommentHidden).toHaveBeenCalledWith(11, false)
    );
    expect(screen.getByText('숨김')).toBeTruthy();
  });
});
