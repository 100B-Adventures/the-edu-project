import { beforeEach, describe, expect, test, vi } from 'vitest';

import { loadSalesOffers } from './use-sales-offers';

const mocks = vi.hoisted(() => ({
  publicCatalog: vi.fn(),
  getCourses: vi.fn(),
  getCourseProducts: vi.fn(),
}));

vi.mock('../api/slice3.repository', () => ({
  slice3Repository: { publicCatalog: mocks.publicCatalog },
}));
vi.mock('@/entities/course', () => ({
  repository: {
    getCourses: mocks.getCourses,
    getCourseProducts: mocks.getCourseProducts,
  },
}));

const product = (productId: number, planType: string, price: number) => ({
  productId,
  planType,
  price,
  best: true,
});

describe('판매 상품 찾기 (FDD NB-15, 대조표 #7~#9)', () => {
  beforeEach(() => vi.clearAllMocks());

  test('T-OFR-1 카탈로그 id 로 전자책(SELF_PACED)·프로그램(MANAGED) 상품을 읽는다', async () => {
    mocks.publicCatalog.mockResolvedValue({
      ebookCourseId: 1000,
      program58CourseId: 1002,
    });
    mocks.getCourseProducts.mockImplementation(async (id: number) =>
      id === 1000
        ? [product(1, 'SELF_PACED', 129000)]
        : [product(7, 'MANAGED', 280000)]
    );
    await expect(loadSalesOffers()).resolves.toEqual({
      program: { courseId: 1002, productId: 7, price: 280000 },
      ebook: { courseId: 1000, productId: 1, price: 129000 },
    });
    expect(mocks.getCourses).not.toHaveBeenCalled();
  });

  test('T-OFR-2 카탈로그 id 가 null 이면 두 상품 모두 없음이고 강의 목록에서 대신 고르지 않는다(12-20 운영: 전자책 받기가 무료 강의 1000 으로 갔다)', async () => {
    mocks.publicCatalog.mockResolvedValue({
      ebookCourseId: null,
      program58CourseId: null,
    });
    mocks.getCourses.mockResolvedValue({
      content: [{ courseId: 1000, title: '수학Ⅰ', price: 0 }],
      hasNext: false,
    });
    mocks.getCourseProducts.mockResolvedValue([
      product(1, 'SELF_PACED', 129000),
      product(3, 'MANAGED', 190000),
    ]);
    await expect(loadSalesOffers()).resolves.toEqual({
      program: null,
      ebook: null,
    });
    expect(mocks.getCourses).not.toHaveBeenCalled();
    expect(mocks.getCourseProducts).not.toHaveBeenCalled();
  });

  test('T-OFR-3 카탈로그 조회가 실패(null)해도 다른 강의를 전자책·58일로 보이지 않는다', async () => {
    mocks.publicCatalog.mockResolvedValue(null);
    mocks.getCourses.mockResolvedValue({
      content: [{ courseId: 1002, title: '오독공 58일', price: 280000 }],
      hasNext: false,
    });
    mocks.getCourseProducts.mockResolvedValue([product(7, 'MANAGED', 280000)]);
    await expect(loadSalesOffers()).resolves.toEqual({
      program: null,
      ebook: null,
    });
    expect(mocks.getCourses).not.toHaveBeenCalled();
  });

  test('T-OFR-3b 한쪽만 id 가 있으면 그쪽만 상품이 되고 다른 쪽은 null 이다', async () => {
    mocks.publicCatalog.mockResolvedValue({
      ebookCourseId: null,
      program58CourseId: 1002,
    });
    mocks.getCourseProducts.mockResolvedValue([product(7, 'MANAGED', 280000)]);
    const offers = await loadSalesOffers();
    expect(offers.ebook).toBeNull();
    expect(offers.program).toEqual({
      courseId: 1002,
      productId: 7,
      price: 280000,
    });
  });

  test('T-OFR-4 두 상품의 구성 조회는 서로 기다리지 않고 함께 나간다(느린 서버에서 결제 화면이 멈추지 않게)', async () => {
    mocks.publicCatalog.mockResolvedValue({
      ebookCourseId: 1003,
      program58CourseId: 1002,
    });
    const release: Array<() => void> = [];
    mocks.getCourseProducts.mockImplementation(
      (id: number) =>
        new Promise((resolve) => {
          release.push(() =>
            resolve(
              id === 1003
                ? [product(8, 'SELF_PACED', 99000)]
                : [product(7, 'MANAGED', 280000)]
            )
          );
        })
    );
    const pending = loadSalesOffers();
    // 첫 응답이 오기 전에 두 조회가 모두 나가 있어야 한다.
    await vi.waitFor(() => expect(release).toHaveLength(2));
    release.forEach((done) => done());
    const offers = await pending;
    expect(offers.ebook?.price).toBe(99000);
    expect(offers.program?.price).toBe(280000);
  });
});
