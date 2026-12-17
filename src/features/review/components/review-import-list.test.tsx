import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ReviewImportList } from './review-import-list';

const mocks = vi.hoisted(() => ({ query: vi.fn(), refetch: vi.fn() }));

vi.mock('../hooks/use-review', () => ({
  useReviewImportListQuery: mocks.query,
}));

const item = {
  wrongAnswerId: 1,
  importChannel: 'TEXTBOOK',
  destination: 'NEW',
  title: '쎈 수학Ⅱ 112쪽 7번',
  memo: '둘째 조건을 먼저 식으로',
  reviewCount: 2,
  maxReviews: 5,
  status: 'ACTIVE',
};

describe('내가 넣은 문제 목록 (시안 review.html:267, PRD FR-62 E-UP-1)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('T-G5-IMP-FE-4 넣은 문제가 없으면 "아직 넣은 문제가 없어요" 와 두 길(교재에서·사진으로 가져오기)을 보이고 누르면 그 길로 간다', () => {
    mocks.query.mockReturnValue({
      isPending: false,
      isError: false,
      data: { items: [] },
    });
    const onAddBook = vi.fn();
    const onAddPhoto = vi.fn();
    renderWithProviders(
      <ReviewImportList
        onAddBook={onAddBook}
        onAddPhoto={onAddPhoto}
      />
    );
    expect(screen.getByText('아직 넣은 문제가 없어요')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '교재에서' }));
    fireEvent.click(screen.getByRole('button', { name: '사진으로 가져오기' }));
    expect(onAddBook).toHaveBeenCalledTimes(1);
    expect(onAddPhoto).toHaveBeenCalledTimes(1);
  });

  it('T-G5-IMP-FE-5 넣은 문제는 제목·길·도착 칸·회독 수·메모를 한 줄씩 보인다', () => {
    mocks.query.mockReturnValue({
      isPending: false,
      isError: false,
      data: { items: [item, { ...item, wrongAnswerId: 2, memo: null }] },
    });
    renderWithProviders(
      <ReviewImportList
        onAddBook={vi.fn()}
        onAddPhoto={vi.fn()}
      />
    );
    expect(screen.getAllByText('쎈 수학Ⅱ 112쪽 7번')).toHaveLength(2);
    expect(screen.getAllByText(/교재 · 새로 풀 문제 · 2\/5회독/)).toHaveLength(
      2
    );
    expect(screen.getAllByText(/메모 · 둘째 조건을 먼저 식으로/)).toHaveLength(
      1
    );
  });

  it('T-G5-IMP-FE-6 거절: 불러오기에 실패하면 빈 목록으로 속이지 않고 오류와 다시 불러오기를 보인다', () => {
    mocks.query.mockReturnValue({
      isPending: false,
      isError: true,
      refetch: mocks.refetch,
    });
    renderWithProviders(
      <ReviewImportList
        onAddBook={vi.fn()}
        onAddPhoto={vi.fn()}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent('목록을 못 불러왔어요');
    expect(screen.queryByText('아직 넣은 문제가 없어요')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(mocks.refetch).toHaveBeenCalled();
  });

  it('T-G5-IMP-FE-8 같은 문제가 두 길로 들어왔으면 한 줄에 출처 이름이 둘 붙는다(PRD AC-62g)', () => {
    mocks.query.mockReturnValue({
      isPending: false,
      isError: false,
      data: { items: [{ ...item, sources: ['교재', '오늘 푼 문제'] }] },
    });
    renderWithProviders(
      <ReviewImportList
        onAddBook={() => {}}
        onAddPhoto={() => {}}
      />
    );
    expect(screen.getByTestId('review-import-items').textContent).toContain(
      '교재 · 오늘 푼 문제'
    );
  });
});
