import ConsultCaseDetailPage from '@/app/(public)/consult/[id]/page';
import ConsultPage from '@/app/(public)/consult/page';
import { link } from '@/shared/constants';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// jsdom 은 svg 불러오기를 못 그린다. 아이콘만 비운다.
vi.mock('@/shared/components/ui', () => ({ Icon: { Mail: () => null } }));
vi.mock('@/features/consult/components/consult-form', () => ({
  ConsultPageBody: () => <div>상담 본문</div>,
}));
vi.mock('@/features/consult/components/consult-case-article', () => ({
  ConsultCaseArticle: () => <div>사례 본문</div>,
}));
vi.mock('@/entities/consultation-lead', () => ({
  repository: {
    getCaseDetail: vi.fn().mockResolvedValue({ question: 'q', summary: 's' }),
    getCaseList: vi.fn().mockResolvedValue({ content: [] }),
  },
}));

const expectOperatorFooter = () => {
  const footer = screen.getByRole('contentinfo');
  ['정성컴퍼니', '조성진', '798-31-01774', '203호', '010-6856-6609'].forEach(
    (value) => expect(footer).toHaveTextContent(value)
  );
  expect(
    screen.getByRole('link', { name: '개인정보 처리방침' })
  ).toHaveAttribute('href', link.privacy);
  expect(
    screen.getByRole('link', { name: '이용약관 전문 보기' })
  ).toHaveAttribute('href', link.terms);
  ['개인정보 처리방침', '이용약관 전문 보기'].forEach((name) =>
    expect(screen.getByRole('link', { name })).toHaveAttribute(
      'rel',
      'noopener noreferrer'
    )
  );
};

describe('상담 화면의 운영자 정보 꼬리말', () => {
  it('/consult 에 사업자 정보와 처리방침·약관 링크가 보인다', () => {
    render(<ConsultPage />);
    expectOperatorFooter();
  });

  it('/consult/[id] 에도 같은 꼬리말이 보인다', async () => {
    render(
      await ConsultCaseDetailPage({ params: Promise.resolve({ id: '1' }) })
    );
    expectOperatorFooter();
  });
});
