import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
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

const toastError = vi.hoisted(() => vi.fn());
vi.mock('react-toastify', () => ({
  toast: { error: toastError, success: vi.fn() },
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
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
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
    const like = await screen.findByRole('button', {
      name: /도움이 됐어요 48/,
    });
    fireEvent.click(like);
    expect(
      await screen.findByText('로그인하면 좋아요할 수 있어요')
    ).toBeTruthy();
    expect(mocks.setLike).not.toHaveBeenCalled();
    expect(mocks.getReactions).toHaveBeenCalledWith(501, false);
  });

  test('RX-02 비로그인 댓글 입력칸은 없고 로그인 링크가 이 글로 돌아오는 주소를 품는다', async () => {
    renderIt();
    const link = await screen.findByRole('link', {
      name: /로그인하고 댓글 쓰기/,
    });
    expect(link.getAttribute('href')).toBe(
      `/login?redirect=${encodeURIComponent('/consult/501')}`
    );
    expect(screen.queryByLabelText('댓글 쓰기')).toBeNull();
  });

  test('RX-03 로그인하면 좋아요가 서버로 가고 누른 상태로 바뀐다', async () => {
    mocks.status = 'authenticated';
    renderIt();
    fireEvent.click(
      await screen.findByRole('button', { name: /도움이 됐어요 48/ })
    );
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
      comment({
        commentId: 21,
        mine: true,
        canDelete: true,
        content: '내 댓글',
      }),
      comment({ commentId: 22, content: '남의 댓글' }),
    ]);
    renderIt();
    const del = await screen.findByRole('button', { name: '내 댓글 지우기' });
    expect(
      screen.getAllByRole('button', { name: '내 댓글 지우기' })
    ).toHaveLength(1);
    fireEvent.click(del);
    await waitFor(() =>
      expect(mocks.deleteComment).toHaveBeenCalledWith(501, 21)
    );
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

  const typeAndSend = async (content: string) => {
    mocks.status = 'authenticated';
    renderIt();
    await screen.findByTestId('consult-comment');
    const input = screen.getByRole('textbox', { name: '댓글 쓰기' });
    fireEvent.change(input, { target: { value: content } });
    fireEvent.click(screen.getByRole('button', { name: '올리기' }));
    return input as HTMLTextAreaElement;
  };

  test('RX-DRAFT-1 올린 뒤 목록을 다시 받는 동안 새로 친 글은 남는다', async () => {
    let save: (value: unknown) => void = () => {};
    mocks.addComment.mockReturnValue(
      new Promise((done) => {
        save = done;
      })
    );
    let reload: (value: unknown) => void = () => {};
    const input = await typeAndSend('보낸 글');
    mocks.getComments.mockReturnValue(
      new Promise((done) => {
        reload = done;
      })
    );
    const before = mocks.getComments.mock.calls.length;

    await act(async () => save(comment({ mine: true })));
    await waitFor(() =>
      expect(mocks.getComments.mock.calls.length).toBeGreaterThan(before)
    );
    fireEvent.change(input, { target: { value: '새로 치는 글' } });
    await act(async () => reload([comment()]));

    expect(input.value).toBe('새로 치는 글');
  });

  test('RX-DRAFT-2 저장하는 동안 입력창이 잠겨 이어 쓸 수 없다', async () => {
    let save: (value: unknown) => void = () => {};
    mocks.addComment.mockReturnValue(
      new Promise((done) => {
        save = done;
      })
    );
    const input = await typeAndSend('보낸 글');

    // 오프라인이면 저장이 대기 상태로 남는다. 잠겨도 쓴 글은 읽고 복사할 수 있어야 한다.
    await waitFor(() => expect(input).toHaveAttribute('readonly'));
    expect(input).toBeEnabled();
    await act(async () => save(comment({ mine: true })));

    await waitFor(() => expect(input).toBeEnabled());
    expect(input.value).toBe('');
  });

  test('RX-DRAFT-3 저장에 성공하면 보낸 글을 비운다', async () => {
    const input = await typeAndSend('보낸 글');

    await waitFor(() => expect(input.value).toBe(''));
  });

  test('RX-DRAFT-4 저장에 실패하면 보낸 글이 남고 다시 고칠 수 있다', async () => {
    mocks.addComment.mockRejectedValue(new Error('실패'));
    const input = await typeAndSend('보낸 글');

    // 실패 안내가 뜬 것이 저장이 끝났다는 신호다.
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        '댓글을 올리지 못했어요. 잠시 뒤 다시 해 주세요.'
      )
    );
    await waitFor(() => expect(input).toBeEnabled());
    expect(input.value).toBe('보낸 글');
  });
});
