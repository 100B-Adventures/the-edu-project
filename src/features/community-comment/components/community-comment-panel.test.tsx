import type { ComponentProps } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import {
  CommunityCommentPanel,
  type CommunityCommentView,
} from './community-comment-panel';

const comments: CommunityCommentView[] = [
  {
    id: 11,
    parentCommentId: null,
    authorNickname: '기하학생',
    authorRole: 'STUDENT',
    content: '단위원 그림 덕분에 이해했어요.',
    createdAt: '2026-11-29T10:00:00+09:00',
    deleted: false,
    canEdit: false,
    canDelete: false,
    canHide: false,
    hiddenByOwner: null,
    mine: false,
    safetyTarget: null,
  },
  {
    id: 12,
    parentCommentId: 11,
    authorNickname: '내 닉네임',
    authorRole: 'STUDENT',
    content: '저도 다음 노트에 이 풀이를 써 볼게요.',
    createdAt: '2026-11-29T10:10:00+09:00',
    deleted: false,
    canEdit: true,
    canDelete: true,
    canHide: false,
    hiddenByOwner: null,
    mine: true,
    safetyTarget: null,
  },
];

const renderPanel = (
  overrides: Partial<ComponentProps<typeof CommunityCommentPanel>> = {}
) => {
  const props: ComponentProps<typeof CommunityCommentPanel> = {
    comments,
    loading: false,
    loadError: false,
    composerAccess: 'allowed',
    canManageComments: false,
    commentsEnabled: true,
    settingsPending: false,
    loginHref: '/login?redirect=%2Fcommunity%2Fnotes%2F91',
    draft: '',
    createPending: false,
    mutationError: null,
    deletingCommentIds: new Set<number>(),
    visibilityPendingCommentId: null,
    safetyPendingCommentId: null,
    activeAction: null,
    actionDraft: '',
    actionPending: false,
    onDraftChange: vi.fn(),
    onCreate: vi.fn(),
    onRetry: vi.fn(),
    onDelete: vi.fn(),
    onStartReply: vi.fn(),
    onStartEdit: vi.fn(),
    onToggleVisibility: vi.fn(),
    onToggleComments: vi.fn(),
    onReport: vi.fn(),
    onBlockAuthor: vi.fn(),
    onActionDraftChange: vi.fn(),
    onSubmitAction: vi.fn(),
    onCancelAction: vi.fn(),
    ...overrides,
  };
  return {
    ...render(<CommunityCommentPanel {...props} />),
    props,
  };
};

describe('CommunityCommentPanel', () => {
  test('게스트는 실제 댓글을 읽고 로그인 경로만 보며 작성 입력과 삭제 권한을 받지 않는다', () => {
    renderPanel({ composerAccess: 'guest', onDelete: undefined });

    expect(screen.getByText('단위원 그림 덕분에 이해했어요.')).toBeVisible();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '삭제' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '로그인하기' })).toHaveAttribute(
      'href',
      '/login?redirect=%2Fcommunity%2Fnotes%2F91'
    );
  });

  test('무료 회원과 보호자에게 승인 문구만 보이고 작성 입력과 로그인 버튼을 숨긴다', () => {
    renderPanel({ composerAccess: 'member-read-only', onDelete: undefined });

    expect(
      screen.getByText('프로그램 참여 학생만 댓글을 쓸 수 있어요.')
    ).toBeVisible();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: '로그인하기' })
    ).not.toBeInTheDocument();
  });

  test('로그인 사용자는 댓글을 작성하고 실제 mine 댓글에만 삭제 동작을 받는다', () => {
    const onCreate = vi.fn();
    const onDelete = vi.fn();
    const onDraftChange = vi.fn();
    renderPanel({
      draft: '  도움이 됐어요.  ',
      onCreate,
      onDelete,
      onDraftChange,
    });

    expect(screen.getAllByRole('button', { name: '삭제' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    expect(onDelete).toHaveBeenCalledWith(12);

    fireEvent.change(
      screen.getByRole('textbox', { name: '이 노트에 한마디' }),
      {
        target: { value: '수정한 댓글' },
      }
    );
    expect(onDraftChange).toHaveBeenCalledWith('수정한 댓글');
    fireEvent.click(screen.getByRole('button', { name: '댓글 남기기' }));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  test('등록 실패는 작성 내용을 유지하고 빈 목록과 조회 재시도를 각각 표시한다', () => {
    const view = renderPanel({
      comments: [],
      draft: '실패해도 남아야 하는 댓글',
      mutationError: '댓글을 등록하지 못했어요. 작성한 내용은 그대로 두었어요.',
    });

    expect(screen.getByText('아직 댓글이 없어요.')).toBeVisible();
    expect(screen.getByRole('textbox')).toHaveValue(
      '실패해도 남아야 하는 댓글'
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      '작성한 내용은 그대로 두었어요.'
    );

    view.unmount();
    const onRetry = vi.fn();
    renderPanel({ comments: [], loadError: true, onRetry });
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  test('T-S2-COMMENT-13 원댓글 답글과 본인 수정 동작을 각각 정확한 댓글 ID로 연다', () => {
    const onStartReply = vi.fn();
    const onStartEdit = vi.fn();
    renderPanel({ onStartReply, onStartEdit });

    fireEvent.click(screen.getByRole('button', { name: '답글' }));
    expect(onStartReply).toHaveBeenCalledWith(11);
    fireEvent.click(screen.getByRole('button', { name: '수정' }));
    expect(onStartEdit).toHaveBeenCalledWith(
      12,
      '저도 다음 노트에 이 풀이를 써 볼게요.'
    );
  });

  test('T-S2-COMMENT-14 노트 작성자는 서버 hiddenByOwner 값으로 숨김과 해제를 전환한다', () => {
    const onToggleVisibility = vi.fn();
    renderPanel({
      comments: [
        {
          ...comments[0]!,
          authorRole: 'TEACHER',
          canHide: true,
          hiddenByOwner: false,
        },
      ],
      onToggleVisibility,
    });

    expect(screen.getByText('선생님')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '숨기기' }));
    expect(onToggleVisibility).toHaveBeenCalledWith(11, true);
  });

  test('T-S2-COMMENT-15 수정 입력은 실패 안내와 원문을 유지한 채 다시 제출한다', () => {
    const onActionDraftChange = vi.fn();
    const onSubmitAction = vi.fn();
    renderPanel({
      activeAction: { type: 'edit', commentId: 12 },
      actionDraft: '수정 중인 댓글',
      mutationError: '금칙어, 연락처, 외부 링크는 댓글에 쓸 수 없어요.',
      onActionDraftChange,
      onSubmitAction,
    });

    const input = screen.getByRole('textbox', { name: '댓글 수정' });
    expect(input).toHaveValue('수정 중인 댓글');
    fireEvent.change(input, { target: { value: '다시 수정' } });
    expect(onActionDraftChange).toHaveBeenCalledWith('다시 수정');
    fireEvent.click(screen.getByRole('button', { name: '수정 완료' }));
    expect(onSubmitAction).toHaveBeenCalledTimes(1);
  });

  test('T-S2-COMMENT-19 노트 작성자만 빈 목록에서도 댓글 받기 설정을 변경한다', () => {
    const onToggleComments = vi.fn();
    const view = renderPanel({
      comments: [],
      canManageComments: true,
      commentsEnabled: true,
      onToggleComments,
    });

    fireEvent.click(screen.getByRole('button', { name: '댓글 받기 끄기' }));
    expect(onToggleComments).toHaveBeenCalledWith(false);

    view.rerender(
      <CommunityCommentPanel
        {...view.props}
        comments={[]}
        canManageComments={false}
      />
    );
    expect(
      screen.queryByRole('button', { name: /댓글 받기/ })
    ).not.toBeInTheDocument();
  });

  test('T-S2-COMMENT-21 서버 safetyTarget의 댓글과 회원 식별자만 신고와 차단에 전달한다', () => {
    const onReport = vi.fn();
    const onBlockAuthor = vi.fn();
    renderPanel({
      comments: [
        {
          ...comments[0]!,
          safetyTarget: {
            reportKind: 'COMMENT',
            reportTargetId: 11,
            blockTargetMemberId: 77,
          },
        },
      ],
      onReport,
      onBlockAuthor,
    });

    fireEvent.click(screen.getByRole('button', { name: '신고' }));
    expect(onReport).toHaveBeenCalledWith(11);
    fireEvent.click(screen.getByRole('button', { name: '작성자 차단' }));
    expect(onBlockAuthor).toHaveBeenCalledWith(77, 11);
  });
});
