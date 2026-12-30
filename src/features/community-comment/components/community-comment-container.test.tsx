import { fireEvent, render, screen } from '@testing-library/react';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { CommunityCommentContainer } from './community-comment-container';

const mocks = vi.hoisted(() => ({
  sessionStatus: 'unauthenticated',
  sessionRole: 'ROLE_MEMBER',
  query: vi.fn(),
  createMutation: vi.fn(),
  updateMutation: vi.fn(),
  deleteMutation: vi.fn(),
  visibilityMutation: vi.fn(),
  settingsMutation: vi.fn(),
  reportMutation: vi.fn(),
  blockMutation: vi.fn(),
  createMutate: vi.fn(),
  updateMutate: vi.fn(),
  deleteMutate: vi.fn(),
  visibilityMutate: vi.fn(),
  settingsMutate: vi.fn(),
  reportMutate: vi.fn(),
  blockMutate: vi.fn(),
  createReset: vi.fn(),
  updateReset: vi.fn(),
  deleteReset: vi.fn(),
  visibilityReset: vi.fn(),
  settingsReset: vi.fn(),
  reportReset: vi.fn(),
  blockReset: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({
    status: mocks.sessionStatus,
    member:
      mocks.sessionStatus === 'authenticated'
        ? { id: 7, role: mocks.sessionRole }
        : null,
  }),
}));

vi.mock('../hooks/use-community-comments', () => ({
  useCommunityComments: mocks.query,
  useCreateCommunityComment: mocks.createMutation,
  useUpdateCommunityComment: mocks.updateMutation,
  useDeleteCommunityComment: mocks.deleteMutation,
  useSetCommunityCommentVisibility: mocks.visibilityMutation,
  useSetCommunityCommentsEnabled: mocks.settingsMutation,
  useReportCommunityComment: mocks.reportMutation,
  useBlockCommunityCommentAuthor: mocks.blockMutation,
}));

const thread = (comments: object[], canWrite = true) => ({
  publicNoteId: 91,
  commentsEnabled: true,
  canManageComments: false,
  canWrite,
  comments,
});

describe('CommunityCommentContainer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.sessionStatus = 'unauthenticated';
    mocks.sessionRole = 'ROLE_MEMBER';
    mocks.query.mockReturnValue({
      data: thread([
        {
          id: 21,
          publicNoteId: 91,
          parentCommentId: null,
          authorNickname: '공개학생',
          authorRole: 'STUDENT',
          content: '공개 댓글을 읽었어요.',
          createdAt: '2026-11-29T10:00:00+09:00',
          updatedAt: null,
          deleted: false,
          canEdit: false,
          canDelete: false,
          canHide: false,
          hiddenByOwner: null,
          mine: false,
          safetyTarget: null,
        },
      ]),
      isPending: false,
      isError: false,
      refetch: mocks.refetch,
    });
    mocks.createMutation.mockReturnValue({
      isPending: false,
      isError: false,
      error: null,
      mutate: mocks.createMutate,
      reset: mocks.createReset,
    });
    mocks.updateMutation.mockReturnValue({
      isPending: false,
      isError: false,
      error: null,
      mutate: mocks.updateMutate,
      reset: mocks.updateReset,
    });
    mocks.deleteMutation.mockReturnValue({
      isPending: false,
      isError: false,
      error: null,
      variables: undefined,
      mutateAsync: mocks.deleteMutate,
      reset: mocks.deleteReset,
    });
    mocks.visibilityMutation.mockReturnValue({
      isPending: false,
      isError: false,
      error: null,
      variables: undefined,
      mutate: mocks.visibilityMutate,
      reset: mocks.visibilityReset,
    });
    mocks.settingsMutation.mockReturnValue({
      isPending: false,
      isError: false,
      error: null,
      mutate: mocks.settingsMutate,
      reset: mocks.settingsReset,
    });
    mocks.reportMutation.mockReturnValue({
      isPending: false,
      isError: false,
      error: null,
      variables: undefined,
      mutate: mocks.reportMutate,
      reset: mocks.reportReset,
    });
    mocks.blockMutation.mockReturnValue({
      isPending: false,
      isError: false,
      error: null,
      variables: undefined,
      mutate: mocks.blockMutate,
      reset: mocks.blockReset,
    });
  });

  test('T-S2-COMMENT-04 게스트도 공개 노트 ID로 조회하지만 등록 요청은 만들지 않는다', () => {
    render(<CommunityCommentContainer publicNoteId={91} />);

    expect(mocks.query).toHaveBeenCalledWith(91);
    expect(screen.getByText('공개 댓글을 읽었어요.')).toBeVisible();
    expect(screen.getByRole('link', { name: '로그인하기' })).toHaveAttribute(
      'href',
      '/login?redirect=%2Fcommunity%2Fnotes%2F91'
    );
    expect(mocks.createMutate).not.toHaveBeenCalled();
  });

  test.each(['ROLE_MEMBER', 'ROLE_PARENT'])(
    'T-S2-COMMENT-09 %s는 댓글을 읽지만 작성 mutation을 받지 않는다',
    (role) => {
      mocks.sessionStatus = 'authenticated';
      mocks.sessionRole = role;
      render(<CommunityCommentContainer publicNoteId={91} />);

      expect(screen.getByText('공개 댓글을 읽었어요.')).toBeVisible();
      expect(
        screen.getByText('프로그램 참여 학생만 댓글을 쓸 수 있어요.')
      ).toBeVisible();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      expect(mocks.createMutate).not.toHaveBeenCalled();
    }
  );

  test('T-S2-COMMENT-05 등록 실패 상태는 사용자가 쓴 내용을 지우지 않는다', () => {
    mocks.sessionStatus = 'authenticated';
    mocks.sessionRole = 'ROLE_STUDENT';
    mocks.createMutation.mockReturnValue({
      isPending: false,
      isError: true,
      error: new Error('network'),
      mutate: mocks.createMutate,
      reset: mocks.createReset,
    });
    render(<CommunityCommentContainer publicNoteId={91} />);

    const input = screen.getByRole('textbox', { name: '이 노트에 한마디' });
    fireEvent.change(input, { target: { value: '지워지면 안 되는 댓글' } });
    fireEvent.click(screen.getByRole('button', { name: '댓글 남기기' }));

    expect(mocks.createMutate).toHaveBeenCalledWith(
      { content: '지워지면 안 되는 댓글', parentCommentId: null },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
    expect(input).toHaveValue('지워지면 안 되는 댓글');
  });

  test('T-S2-COMMENT-06 성공 응답 뒤에만 작성 내용을 비운다', () => {
    mocks.sessionStatus = 'authenticated';
    mocks.sessionRole = 'ROLE_STUDENT';
    mocks.createMutate.mockImplementation(
      (_request: object, options: { onSuccess?: () => void }) =>
        options.onSuccess?.()
    );
    render(<CommunityCommentContainer publicNoteId={91} />);

    const input = screen.getByRole('textbox', { name: '이 노트에 한마디' });
    fireEvent.change(input, { target: { value: '등록할 댓글' } });
    fireEvent.click(screen.getByRole('button', { name: '댓글 남기기' }));

    expect(input).toHaveValue('');
  });

  test('T-S2-COMMENT-07 서버 mine 댓글에만 실제 삭제 mutation을 연결한다', () => {
    mocks.sessionStatus = 'authenticated';
    mocks.sessionRole = 'ROLE_STUDENT';
    mocks.query.mockReturnValue({
      data: thread([
        {
          id: 21,
          publicNoteId: 91,
          parentCommentId: null,
          authorNickname: '내 닉네임',
          authorRole: 'STUDENT',
          content: '내 댓글',
          createdAt: '2026-11-29T10:00:00+09:00',
          updatedAt: null,
          deleted: false,
          canEdit: true,
          canDelete: true,
          canHide: false,
          hiddenByOwner: null,
          mine: true,
        },
        {
          id: 22,
          publicNoteId: 91,
          parentCommentId: null,
          authorNickname: '다른 학생',
          authorRole: 'STUDENT',
          content: '다른 학생 댓글',
          createdAt: '2026-11-29T10:10:00+09:00',
          updatedAt: null,
          deleted: false,
          canEdit: false,
          canDelete: false,
          canHide: false,
          hiddenByOwner: null,
          mine: false,
        },
      ]),
      isPending: false,
      isError: false,
      refetch: mocks.refetch,
    });
    render(<CommunityCommentContainer publicNoteId={91} />);

    expect(screen.getAllByRole('button', { name: '삭제' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    expect(mocks.deleteMutate).toHaveBeenCalledWith(21);
  });

  test('T-S2-COMMENT-16 답글은 선택한 원댓글 ID를 계약 payload로 전달한다', () => {
    mocks.sessionStatus = 'authenticated';
    mocks.sessionRole = 'ROLE_STUDENT';
    render(<CommunityCommentContainer publicNoteId={91} />);

    fireEvent.click(screen.getByRole('button', { name: '답글' }));
    fireEvent.change(screen.getByRole('textbox', { name: '답글 작성' }), {
      target: { value: '한 단계 답글' },
    });
    fireEvent.click(screen.getByRole('button', { name: '답글 남기기' }));
    expect(mocks.createMutate).toHaveBeenCalledWith(
      { content: '한 단계 답글', parentCommentId: 21 },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  test('T-S2-COMMENT-17 수정은 작성자 댓글 ID와 보존된 원문을 PATCH 입력으로 전달한다', () => {
    mocks.sessionStatus = 'authenticated';
    mocks.sessionRole = 'ROLE_STUDENT';
    mocks.query.mockReturnValue({
      data: thread([
        {
          id: 21,
          publicNoteId: 91,
          parentCommentId: null,
          authorNickname: '내 닉네임',
          authorRole: 'STUDENT',
          content: '수정 전 댓글',
          createdAt: '2026-11-29T10:00:00+09:00',
          updatedAt: null,
          deleted: false,
          canEdit: true,
          canDelete: true,
          canHide: false,
          hiddenByOwner: null,
          mine: true,
        },
      ]),
      isPending: false,
      isError: false,
      refetch: mocks.refetch,
    });
    render(<CommunityCommentContainer publicNoteId={91} />);

    fireEvent.click(screen.getByRole('button', { name: '수정' }));
    const input = screen.getByRole('textbox', { name: '댓글 수정' });
    expect(input).toHaveValue('수정 전 댓글');
    fireEvent.change(input, { target: { value: '수정 후 댓글' } });
    fireEvent.click(screen.getByRole('button', { name: '수정 완료' }));
    expect(mocks.updateMutate).toHaveBeenCalledWith(
      { commentId: 21, content: '수정 후 댓글' },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  test.each([
    [422, 'PROHIBITED_CONTENT', '금칙어, 연락처, 외부 링크'],
    [429, 'RATE_LIMITED', '1분에 5개'],
  ])(
    'T-S2-COMMENT-18 HTTP %s 오류는 입력을 보존하고 전용 복구 안내를 표시한다',
    (status, errorCode, message) => {
      mocks.sessionStatus = 'authenticated';
      mocks.sessionRole = 'ROLE_STUDENT';
      mocks.createMutation.mockReturnValue({
        isPending: false,
        isError: true,
        error: {
          isAxiosError: true,
          response: { status, data: { errorCode } },
        },
        mutate: mocks.createMutate,
        reset: mocks.createReset,
      });
      render(<CommunityCommentContainer publicNoteId={91} />);

      const input = screen.getByRole('textbox', { name: '이 노트에 한마디' });
      fireEvent.change(input, { target: { value: '보존할 댓글' } });
      expect(input).toHaveValue('보존할 댓글');
      expect(screen.getByRole('alert')).toHaveTextContent(message);
    }
  );

  test('T-S2-COMMENT-08c 다시 받기가 실패해도 받아 둔 댓글 목록은 남긴다', () => {
    mocks.query.mockReturnValue({
      data: thread([
        {
          id: 21,
          publicNoteId: 91,
          parentCommentId: null,
          authorNickname: '내 닉네임',
          authorRole: 'STUDENT',
          content: '남아 있어야 할 댓글',
          createdAt: '2026-11-29T10:00:00+09:00',
          updatedAt: null,
          deleted: false,
          canEdit: false,
          canDelete: false,
          canHide: false,
          hiddenByOwner: null,
          mine: false,
        },
      ]),
      isPending: false,
      isError: true,
      error: null,
      refetch: mocks.refetch,
    });
    render(<CommunityCommentContainer publicNoteId={91} />);
    expect(screen.getByText('남아 있어야 할 댓글')).toBeInTheDocument();
    expect(
      screen.queryByText('댓글을 불러오지 못했어요', { exact: false })
    ).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(
      '새로 불러오지 못했어요'
    );
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(mocks.refetch).toHaveBeenCalled();
  });

  test.each([403, 404])(
    'T-S2-COMMENT-08d 다시 받기가 %s 면 받아 둔 목록 대신 오류 안내를 보인다',
    (status) => {
      mocks.query.mockReturnValue({
        data: thread([]),
        isPending: false,
        isError: true,
        error: new AxiosError('x', undefined, undefined, undefined, {
          status,
          data: {},
        } as never),
        refetch: mocks.refetch,
      });
      render(<CommunityCommentContainer publicNoteId={91} />);
      expect(screen.getByText('댓글을 불러오지 못했어요.')).toBeInTheDocument();
      expect(
        screen.getByText(
          status === 403 ? '지금 볼 수 없어요' : '찾지 못했어요',
          { exact: false }
        )
      ).toBeInTheDocument();
      expect(screen.queryByText('인터넷 연결', { exact: false })).toBeNull();
    }
  );

  test('T-S2-COMMENT-08f 다시 받는 중에는 다시 시도를 누를 수 없다', () => {
    mocks.query.mockReturnValue({
      data: thread([]),
      isPending: false,
      isError: true,
      isFetching: true,
      error: null,
      refetch: mocks.refetch,
    });
    render(<CommunityCommentContainer publicNoteId={91} />);
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeDisabled();
  });

  test('T-S2-COMMENT-08g 오류 화면에서 다시 받는 중에는 다시 불러오기를 누를 수 없다', () => {
    mocks.query.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      isFetching: true,
      error: null,
      refetch: mocks.refetch,
    });
    render(<CommunityCommentContainer publicNoteId={91} />);
    expect(
      screen.getByRole('button', { name: '다시 불러오기' })
    ).toBeDisabled();
  });

  test('T-S2-COMMENT-08e 받아 둔 것 없이 실패하면 오류 안내를 보인다', () => {
    mocks.query.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      error: new Error('network'),
      refetch: mocks.refetch,
    });
    render(<CommunityCommentContainer publicNoteId={91} />);
    expect(screen.getByText('댓글을 불러오지 못했어요.')).toBeInTheDocument();
    expect(
      screen.queryByText('새로 불러오지 못했어요', { exact: false })
    ).toBeNull();
  });

  test('T-S2-COMMENT-08b 삭제에 실패한 댓글이 목록에서 사라지면 그 실패 안내도 내린다', async () => {
    mocks.sessionStatus = 'authenticated';
    mocks.sessionRole = 'ROLE_STUDENT';
    mocks.query.mockReturnValue({
      data: thread([
        {
          id: 21,
          publicNoteId: 91,
          parentCommentId: null,
          authorNickname: '내 닉네임',
          authorRole: 'STUDENT',
          content: '내 댓글',
          createdAt: '2026-11-29T10:00:00+09:00',
          updatedAt: null,
          deleted: false,
          canEdit: true,
          canDelete: true,
          canHide: false,
          hiddenByOwner: null,
          mine: true,
        },
      ]),
      isPending: false,
      isError: false,
      refetch: mocks.refetch,
    });
    mocks.deleteMutate.mockRejectedValue({
      isAxiosError: true,
      response: { status: 404 },
    });
    const { rerender } = render(
      <CommunityCommentContainer publicNoteId={91} />
    );
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    mocks.query.mockReturnValue({
      data: thread([]),
      isPending: false,
      isError: false,
      refetch: mocks.refetch,
    });
    rerender(<CommunityCommentContainer publicNoteId={91} />);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('T-S2-COMMENT-08 삭제 실패는 서버 상태를 안내하고 같은 본인 댓글 재시도를 남긴다', async () => {
    mocks.sessionStatus = 'authenticated';
    mocks.sessionRole = 'ROLE_STUDENT';
    mocks.query.mockReturnValue({
      data: thread([
        {
          id: 21,
          publicNoteId: 91,
          parentCommentId: null,
          authorNickname: '내 닉네임',
          authorRole: 'STUDENT',
          content: '내 댓글',
          createdAt: '2026-11-29T10:00:00+09:00',
          updatedAt: null,
          deleted: false,
          canEdit: true,
          canDelete: true,
          canHide: false,
          hiddenByOwner: null,
          mine: true,
        },
      ]),
      isPending: false,
      isError: false,
      refetch: mocks.refetch,
    });
    mocks.deleteMutate.mockRejectedValue({
      isAxiosError: true,
      response: { status: 404 },
    });
    render(<CommunityCommentContainer publicNoteId={91} />);

    fireEvent.click(screen.getByRole('button', { name: '삭제' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '이미 삭제됐거나 찾을 수 없는 댓글이에요.'
    );
    fireEvent.click(await screen.findByRole('button', { name: '삭제' }));
    expect(mocks.deleteMutate).toHaveBeenCalledTimes(2);
    expect(mocks.deleteMutate).toHaveBeenLastCalledWith(21);
  });

  test('T-S2-COMMENT-20 서버 소유권이 있는 작성자만 댓글 받기 설정 mutation을 호출한다', () => {
    mocks.sessionStatus = 'authenticated';
    mocks.sessionRole = 'ROLE_STUDENT';
    mocks.query.mockReturnValue({
      data: { ...thread([]), canManageComments: true },
      isPending: false,
      isError: false,
      refetch: mocks.refetch,
    });
    render(<CommunityCommentContainer publicNoteId={91} />);

    fireEvent.click(screen.getByRole('button', { name: '댓글 받기 끄기' }));
    expect(mocks.settingsMutate).toHaveBeenCalledWith(false);
  });

  test('T-S2-COMMENT-22 서버가 제공한 댓글 ID와 작성자 회원 ID만 신고와 차단 mutation에 전달한다', () => {
    mocks.sessionStatus = 'authenticated';
    mocks.sessionRole = 'ROLE_STUDENT';
    mocks.query.mockReturnValue({
      data: thread([
        {
          id: 31,
          publicNoteId: 91,
          parentCommentId: null,
          authorNickname: '다른 학생',
          authorRole: 'STUDENT',
          content: '검토할 댓글',
          createdAt: '2026-11-29T10:00:00+09:00',
          updatedAt: null,
          deleted: false,
          canEdit: false,
          canDelete: false,
          canHide: false,
          hiddenByOwner: null,
          mine: false,
          safetyTarget: {
            reportKind: 'COMMENT',
            reportTargetId: 31,
            blockTargetMemberId: 88,
          },
        },
      ]),
      isPending: false,
      isError: false,
      refetch: mocks.refetch,
    });
    render(<CommunityCommentContainer publicNoteId={91} />);

    fireEvent.click(screen.getByRole('button', { name: '신고' }));
    expect(mocks.reportMutate).toHaveBeenCalledWith(31);
    fireEvent.click(screen.getByRole('button', { name: '작성자 차단' }));
    expect(mocks.blockMutate).toHaveBeenCalledWith(88);
  });
});
