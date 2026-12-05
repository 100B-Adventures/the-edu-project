import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { CourseDetailClient } from './course-detail-client';

const mocks = vi.hoisted(() => ({
  catalog: vi.fn(),
  products: vi.fn(),
}));

vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: { publicCatalog: mocks.catalog },
}));
vi.mock('@/providers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/providers')>()),
  useSession: () => ({ status: 'unauthenticated' }),
}));
vi.mock('../../hooks', () => ({
  useCourseDetailQuery: () => ({
    data: {
      courseId: 1003,
      title: '당신은 1등급을 원하지 않는다 · 이론편 + 실전편',
      subject: 'MATH',
      description: null,
      price: 0,
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useCourseLessonsQuery: () => ({ data: [] }),
  useCourseProductsQuery: () => mocks.products(),
}));

/** 시험마다 새 QueryClient 를 써서 공개 카탈로그 캐시가 다음 시험으로 새지 않게 한다. */
const renderFresh = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {ui}
    </QueryClientProvider>
  );

const PRODUCTS = {
  data: [
    {
      productId: 7,
      planType: 'SELF_PACED',
      price: 99000,
      best: false,
      refundGuaranteed: false,
    },
  ],
  isLoading: false,
  isError: false,
};

const BANNED = [
  '영상 강의',
  '매일 3제',
  '50~100일',
  '전액 환급',
  '학부모 주간 리포트',
  '무료 수강 가능',
  '문제풀이 3회',
];

afterEach(() => cleanup());

describe('pub.ebook 전자책 코스 상세', () => {
  beforeEach(() => {
    mocks.catalog.mockReset();
    mocks.products.mockReset();
    mocks.products.mockReturnValue(PRODUCTS);
  });

  test('T-EBK-1 전자책 코스는 58일 전용 문구 없이 서버 상품 가격으로 판매 상세를 그린다', async () => {
    mocks.catalog.mockResolvedValue({
      ebookCourseId: 1003,
      program58CourseId: 1002,
    });
    const { container } = renderFresh(
      <CourseDetailClient courseId={1003} />
    );
    expect(await screen.findByTestId('ebook-course-detail')).toBeVisible();
    const text = container.textContent ?? '';
    for (const banned of BANNED) expect(text).not.toContain(banned);
    expect(screen.getByTestId('ebook-offer')).toHaveTextContent('99,000원');
    expect(screen.getAllByTestId('ebook-buy-button')[0]).toHaveTextContent(
      '99,000원에 책 받기'
    );
  });

  test('T-EBK-2 상품이 없으면 가격을 만들지 않고 구매 버튼을 잠근다', async () => {
    mocks.catalog.mockResolvedValue({
      ebookCourseId: 1003,
      program58CourseId: 1002,
    });
    mocks.products.mockReturnValue({ data: [], isLoading: false, isError: false });
    const { container } = renderFresh(
      <CourseDetailClient courseId={1003} />
    );
    await screen.findByTestId('ebook-course-detail');
    expect(container.textContent ?? '').not.toMatch(/\d{2,3},\d{3}원/);
    expect(screen.getAllByTestId('ebook-buy-button')[0]).toBeDisabled();
  });

  test('T-EBK-3 58일 코스(전자책 코스가 아님)는 기존 화면 그대로다', async () => {
    mocks.catalog.mockResolvedValue({
      ebookCourseId: 1003,
      program58CourseId: 1002,
    });
    const { container } = renderFresh(
      <CourseDetailClient courseId={1002} />
    );
    expect(await screen.findByTestId('course-free-ot-card')).toBeVisible();
    expect(screen.queryByTestId('ebook-course-detail')).toBeNull();
    expect(container.textContent).toContain('관리형 등급 인증 시 전액 환급');
  });

  test('T-EBK-4 카탈로그가 비어 있어도 기존 화면으로 떨어진다', async () => {
    mocks.catalog.mockResolvedValue(null);
    renderFresh(<CourseDetailClient courseId={1003} />);
    expect(await screen.findByTestId('course-free-ot-card')).toBeVisible();
    expect(screen.queryByTestId('ebook-course-detail')).toBeNull();
  });
});
