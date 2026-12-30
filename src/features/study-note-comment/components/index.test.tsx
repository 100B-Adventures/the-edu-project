import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StudyNoteDetailCommentSection } from './index';

vi.mock('@/shared/hooks', () => ({
  useRole: () => ({ role: 'ROLE_STUDENT', isLoading: false }),
}));
vi.mock('../hooks/use-comment', () => ({
  useCommentList: () => ({ data: [], isPending: false, isError: true }),
  useParentCommentList: () => ({ isPending: true, isError: false }),
}));
vi.mock('./comment-item', () => ({ CommentItem: () => null }));
vi.mock('./comment-write-area', () => ({
  CommentWriteArea: () => <textarea aria-label="댓글 쓰기" />,
}));

describe('P-02 댓글 목록 다시 읽기 실패', () => {
  it('[P-02 거절] 앞서 받은 목록이 있으면 댓글 쓰는 칸을 걷어내지 않는다', () => {
    render(
      <StudyNoteDetailCommentSection
        studyRoomId="1"
        studyNoteId="2"
      />
    );
    expect(screen.getByLabelText('댓글 쓰기')).toBeInTheDocument();
  });
});
