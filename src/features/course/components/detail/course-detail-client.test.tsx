import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { CourseDetailClient } from './course-detail-client';

const mocks = vi.hoisted(() => ({
  catalog: vi.fn(),
  products: vi.fn(),
  push: vi.fn(),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ push: mocks.push, replace: vi.fn() }),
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

  test('T-EBK-1b 비회원도 책 받기를 누르면 결제 화면으로 간다 (M16)', async () => {
    mocks.catalog.mockResolvedValue({
      ebookCourseId: 1003,
      program58CourseId: 1002,
    });
    renderFresh(<CourseDetailClient courseId={1003} />);
    await screen.findByTestId('ebook-course-detail');
    fireEvent.click(screen.getAllByTestId('ebook-buy-button')[0]!);
    expect(mocks.push).toHaveBeenCalledWith(
      expect.stringMatching(/^\/checkout\?courseId=1003&productId=\d+$/)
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

  test('T-EBK-5 시안 순서대로 쪽 미리보기, 자가진단, 호르몬 띠, 적합, 비교, 등급, 진단, 목차, 저자, 후기, 가격, 질문 순서다', async () => {
    mocks.catalog.mockResolvedValue({
      ebookCourseId: 1003,
      program58CourseId: 1002,
    });
    const { container } = renderFresh(<CourseDetailClient courseId={1003} />);
    await screen.findByTestId('ebook-course-detail');
    const text = container.textContent ?? '';
    const order = [
      '결제 전에, 책 속을 먼저 보세요',
      '열심히 하는데 왜 그대로일까요?',
      '지배당할 것인가,',
      '쓸 마음이 없다면 사지 마세요',
      '같은 1년, 끝에 남는 것이 다릅니다',
      '1등급의 공부법이 4등급에게는 독이 됩니다',
      '성적이 오르는 행동 여섯 가지',
      '194쪽, 이 순서로 읽고 씁니다',
      '저도 3등급 언저리였어요',
      '같은 방식으로 공부한 학생들이 남긴 말',
      '과외 300만원, 이 책은',
      '결제 전에 제일 많이 묻는 것',
    ].map((title) => text.indexOf(title));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  test('T-EBK-6 쪽 미리보기 6장, 가격 카드, 자가진단 선택 수가 보인다', async () => {
    mocks.catalog.mockResolvedValue({
      ebookCourseId: 1003,
      program58CourseId: 1002,
    });
    renderFresh(<CourseDetailClient courseId={1003} />);
    const pages = await screen.findByTestId('ebook-pages');
    expect(pages.querySelectorAll('img')).toHaveLength(6);
    expect(screen.getByTestId('ebook-buy-card')).toHaveTextContent('99,000원');
    const pain = screen.getByTestId('ebook-pain');
    expect(pain).toHaveTextContent('0개 골랐어요.');
    fireEvent.click(
      pain.querySelectorAll('button')[0] as HTMLButtonElement
    );
    expect(pain).toHaveTextContent('1개 골랐어요.');
  });

  test('T-EBK-7 서버 가격에서 파생한 숫자(한 쪽 510원)는 만들지 않는다', async () => {
    mocks.catalog.mockResolvedValue({
      ebookCourseId: 1003,
      program58CourseId: 1002,
    });
    const { container } = renderFresh(<CourseDetailClient courseId={1003} />);
    await screen.findByTestId('ebook-course-detail');
    expect(container.textContent ?? '').not.toContain('510원');
  });

  test('T-EBK-8 등급별 카드는 시안처럼 1024 이상 3칸, 중간 2칸, 좁은 폭 1칸이다', async () => {
    mocks.catalog.mockResolvedValue({
      ebookCourseId: 1003,
      program58CourseId: 1002,
    });
    const { container } = renderFresh(<CourseDetailClient courseId={1003} />);
    await screen.findByTestId('ebook-course-detail');
    const grid = Array.from(container.querySelectorAll('article'))
      .find((node) => node.textContent?.includes('3등급 미만'))
      ?.parentElement;
    expect(grid).toHaveClass('md:grid-cols-2', 'lg:grid-cols-3');
    expect(grid).not.toHaveClass('grid-cols-2');
  });
});
