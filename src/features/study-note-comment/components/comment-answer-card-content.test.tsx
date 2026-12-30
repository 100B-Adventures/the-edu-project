import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CommentAnswerCardContent } from './comment-answer-card-content';

const mocks = vi.hoisted(() => ({ update: vi.fn(), toast: vi.fn() }));

vi.mock('../hooks/use-comment', () => ({
  useUpdateComment: () => ({ mutate: mocks.update, isPending: false }),
  useReadCommentList: () => ({ data: undefined, isPending: false }),
}));
vi.mock('@/shared/lib/toast', () => ({ ShowErrorToast: mocks.toast }));
vi.mock('@/shared/components/editor', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/editor')>()),
  TextEditor: () => <div />,
}));

const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const show = (text: string) =>
  render(
    <CommentAnswerCardContent
      authorName="선생"
      profileImageSrc="/a.png"
      resolvedContent=""
      initialEditContent={doc('처음')}
      editContent={doc(text)}
      isEditing
      teachingNoteId={1}
      commentId={2}
      readCount={0}
      onEditContentChange={() => {}}
      onCancel={() => {}}
    />
  );

describe('댓글 수정 길이', () => {
  it('3000자를 넘으면 보내지 않고 안내한다', () => {
    show('가'.repeat(3001));
    fireEvent.click(screen.getByRole('button', { name: '수정 완료' }));
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      'API_ERROR',
      '댓글은 3000자까지 입력할 수 있어요.'
    );
  });
});
