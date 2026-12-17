import { ConceptNotePanel } from '@/features/edit-shell/components/concept-note-panel';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNoteSearch: () => ({
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    data: {
      items: [
        {
          noteId: 1,
          pageId: 77,
          title: '이차함수 정리',
          nodeName: '이차함수',
          matchedIn: 'TITLE',
          thumbMediaUrl: null,
          revisionCount: 2,
          relatedToChallenge: true,
        },
      ],
      page: 0,
      hasNext: false,
    },
  }),
}));

describe('개념노트 창 구성(시안 solve.html .nls .nlt .nll .nli)', () => {
  it('T-F1-CN1 검색칸·내 노트 전체 링크·칩 셋·이어진 노트 묶음·고친 횟수 칩을 시안대로 보인다', () => {
    renderWithQuery(<ConceptNotePanel challengeId={4012} />);
    expect(screen.getByLabelText('개념노트 찾기')).toHaveAttribute(
      'placeholder',
      '노트 제목·단원 찾기'
    );
    expect(screen.getByRole('link', { name: '내 노트 전체' })).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes'
    );
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      '이 문제',
      '최근',
      '단원별',
    ]);
    expect(screen.getByText('이 문제와 이어진 노트')).toBeVisible();
    // 판 수 2 = 처음 쓴 판 + 고친 1번. '판 2' 같은 옛 말은 쓰지 않는다(D-159).
    expect(screen.getByTestId('concept-note-item-77')).toHaveTextContent(
      '고친 1번'
    );
    expect(screen.queryByText(/판 \d/)).toBeNull();
  });

  it('T-F1-CN2 단원별 칩을 누르면 단원 이름으로 묶는다', async () => {
    const user = userEvent.setup();
    renderWithQuery(<ConceptNotePanel challengeId={4012} />);
    await user.click(screen.getByRole('tab', { name: '단원별' }));
    expect(screen.getByRole('heading', { name: '이차함수' })).toBeVisible();
  });
});

describe('대조표 #18 개념노트 창 항목 → 창 안 상세·‹ 목록', () => {
  it('T-GAP-18 항목을 누르면 창 안에서 상세가 열리고 ‹ 목록으로 돌아온다', async () => {
    const user = userEvent.setup();
    renderWithQuery(<ConceptNotePanel challengeId={4012} />);
    await user.click(screen.getByTestId('concept-note-item-77'));
    expect(screen.getByTestId('concept-note-detail')).toHaveTextContent(
      '이차함수 정리'
    );
    await user.click(screen.getByTestId('concept-note-back'));
    expect(screen.getByTestId('concept-note-item-77')).toBeVisible();
  });
});
