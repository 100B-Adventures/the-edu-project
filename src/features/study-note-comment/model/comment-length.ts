import { getEditorTextLength } from '@/shared/components/editor';
import { ShowErrorToast } from '@/shared/lib/toast';
import type { JSONContent } from '@tiptap/react';

/** 서버 EditorContentLength.MAX_TEXT_LENGTH 와 같은 값. 3000자까지는 저장된다. */
export const COMMENT_MAX_LENGTH = 3000;
export const COMMENT_TOO_LONG_TEXT = `댓글은 ${COMMENT_MAX_LENGTH}자까지 입력할 수 있어요.`;

/** 길이를 넘었으면 안내하고 true. 새 댓글과 댓글 수정이 같이 쓴다. */
export const rejectTooLongComment = (content: JSONContent) => {
  if (getEditorTextLength(content) <= COMMENT_MAX_LENGTH) return false;
  ShowErrorToast('API_ERROR', COMMENT_TOO_LONG_TEXT);
  return true;
};
