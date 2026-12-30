import { ShowErrorToast } from '@/shared/lib/toast';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { COMMENT_TOO_LONG_TEXT, rejectTooLongComment } from './comment-length';

vi.mock('@/shared/lib/toast', () => ({ ShowErrorToast: vi.fn() }));

const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

describe('댓글 길이', () => {
  beforeEach(() => vi.clearAllMocks());

  it('3000자는 받고 안내하지 않는다', () => {
    expect(rejectTooLongComment(doc('가'.repeat(3000)))).toBe(false);
    expect(ShowErrorToast).not.toHaveBeenCalled();
  });

  it('3001자는 거절하고 실제 한도를 말한다', () => {
    expect(rejectTooLongComment(doc('가'.repeat(3001)))).toBe(true);
    expect(ShowErrorToast).toHaveBeenCalledWith(
      'API_ERROR',
      COMMENT_TOO_LONG_TEXT
    );
    expect(COMMENT_TOO_LONG_TEXT).toBe('댓글은 3000자까지 입력할 수 있어요.');
  });
});
