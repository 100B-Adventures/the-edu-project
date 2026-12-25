import type { ReviewCard as ReviewCardData } from '@/entities/wrong-answer';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ReviewCard } from './review-card';

const baseCard = (patch: Partial<ReviewCardData> = {}): ReviewCardData => ({
  wrongAnswerId: 1,
  challengeId: 10,
  title: '외분점 좌표',
  unitName: '수학 · 내분점과 외분점',
  thumbUrl: null,
  reasons: [],
  reasonText: '마무리 못 함',
  dueBadge: { kind: 'DUE_NOW', label: '이제 풀 때' },
  reviewCount: 2,
  maxReviews: 5,
  ...patch,
});

describe('N회독 문제 카드(시안 review.html:254 .pc)', () => {
  it('T-REV-CARD-1 사진이 없으면 글자 대신 빈 자리를 두고, 이유·단원·제목·회독 순서로 보인다', () => {
    const { container } = render(
      <ReviewCard
        card={baseCard()}
        onOpen={vi.fn()}
      />
    );
    expect(container.querySelector('img')).toBeNull();
    const text = screen.getByTestId('review-card').textContent ?? '';
    expect(text.indexOf('마무리 못 함')).toBeLessThan(
      text.indexOf('수학 · 내분점과 외분점')
    );
    expect(text.indexOf('수학 · 내분점과 외분점')).toBeLessThan(
      text.indexOf('외분점 좌표')
    );
    expect(screen.getByTestId('review-card-count')).toHaveTextContent(
      '2/5회독'
    );
  });

  it('T-REV-CARD-2 지금 풀 차례면 "오늘 다시 풀 차례", 아니면 "다시 풀 날 내일"로 보인다', () => {
    const { rerender } = render(
      <ReviewCard
        card={baseCard()}
        onOpen={vi.fn()}
      />
    );
    expect(screen.getByTestId('review-card-next')).toHaveTextContent(
      '오늘 다시 풀 차례'
    );
    rerender(
      <ReviewCard
        card={baseCard({ dueBadge: { kind: 'TOMORROW', label: '내일 풀 때' } })}
        onOpen={vi.fn()}
      />
    );
    expect(screen.getByTestId('review-card-next')).toHaveTextContent(
      '다시 풀 날 내일'
    );
  });
});

describe('mvph 디자인 QA F10: 문제 그림', () => {
  it('좌우를 잘라내지 않고 전체를 담는다', () => {
    const { container } = render(
      <ReviewCard
        card={baseCard({ thumbUrl: 'https://example.com/q.png' })}
        onOpen={vi.fn()}
      />
    );
    const image = container.querySelector('img');
    expect(image?.className).toContain('object-contain');
    expect(image?.className).not.toContain('object-cover');
  });
});

describe('AC-60p 수업에서 온 문제의 출처', () => {
  it('서버가 준 "수업 11/05" 를 카드에 보이고, 출처 글자가 없으면 줄을 만들지 않는다', () => {
    const { rerender } = render(
      <ReviewCard
        card={baseCard({ origin: { code: 'CLASS', label: '수업 11/05' } })}
        onOpen={vi.fn()}
      />
    );
    expect(screen.getByTestId('review-card-origin')).toHaveTextContent(
      '수업 11/05'
    );
    rerender(
      <ReviewCard
        card={baseCard({ origin: { code: 'SELF', label: '' } })}
        onOpen={vi.fn()}
      />
    );
    expect(screen.queryByTestId('review-card-origin')).toBeNull();
  });
});
