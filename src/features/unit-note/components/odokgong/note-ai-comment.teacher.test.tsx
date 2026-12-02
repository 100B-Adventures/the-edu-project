import { renderWithQuery } from '@/tests/features/mvp-h-slice1/helpers';
import { describe, expect, it, vi } from 'vitest';

import { useAiCommentCount } from './note-ai-comment';

const mocks = vi.hoisted(() => ({ versions: vi.fn().mockResolvedValue([]) }));

vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: { versions: mocks.versions },
}));
vi.mock('@/features/concept-note-comment', () => ({
  ConceptNoteCommentContainer: () => null,
  useConceptNoteComment: () => ({ data: undefined }),
}));

const Probe = ({ enabled }: { enabled: boolean }) => {
  useAiCommentCount(4649, enabled, 7);
  return null;
};

describe('선생님 노트 뷰어는 학생용 판 목록 API 를 부르지 않는다(dev 403 x3)', () => {
  it('T-TV403-1 선생님 화면(enabled=false)에서는 판 목록 조회가 0번이다', async () => {
    renderWithQuery(<Probe enabled={false} />);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mocks.versions).not.toHaveBeenCalled();
  });

  it('T-TV403-2 학생 화면(enabled=true)에서는 그대로 판 목록을 읽는다', async () => {
    renderWithQuery(<Probe enabled />);
    await vi.waitFor(() => expect(mocks.versions).toHaveBeenCalledWith(4649));
  });
});
