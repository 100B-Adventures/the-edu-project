import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { EbookSalesEntry } from './ebook-sales-entry';

const state = vi.hoisted(() => ({
  ebook: null as null | { courseId: number; productId: number; price: number },
  loading: false,
  catalog: null as null | { ebookCourseId: number | null },
  catalogLoading: false,
  offersEnabled: [] as boolean[],
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: state.replace }),
}));
vi.mock('../api/slice3.repository', () => ({
  slice3Repository: { publicCatalog: vi.fn() },
}));
vi.mock('../hooks/use-slice3-resource', () => ({
  useSlice3Resource: () => ({
    data: state.catalog,
    loading: state.catalogLoading,
    error: false,
    forbidden: false,
    reload: vi.fn(),
  }),
}));
vi.mock('../hooks/use-sales-offers', () => ({
  useSalesOffers: (enabled = true) => ({
    ...(state.offersEnabled.push(enabled) && {}),
    data: { program: null, ebook: state.ebook },
    loading: state.loading,
    error: false,
    reload: vi.fn(),
  }),
}));

describe('공개 전자책 진입 (시안 home.html:221·247·284, 대조표 #9)', () => {
  beforeEach(() => {
    state.ebook = null;
    state.loading = false;
    state.catalog = null;
    state.catalogLoading = false;
    state.offersEnabled = [];
    state.replace.mockClear();
  });

  test('T-EBK-3 전자책 상품이 있는 강의의 판매 상세로 바로 보낸다', async () => {
    state.ebook = { courseId: 4, productId: 21, price: 99000 };
    render(<EbookSalesEntry />);
    await waitFor(() =>
      expect(state.replace).toHaveBeenCalledWith('/courses/4')
    );
  });

  test('T-EBK-4 상품이 없으면 이유와 서재 미리보기 길을 보여 준다', () => {
    render(<EbookSalesEntry />);
    expect(state.replace).not.toHaveBeenCalled();
    expect(screen.getByText('전자책 판매를 준비하고 있어요')).toBeVisible();
    expect(screen.getByRole('link', { name: '서재 미리보기' })).toHaveAttribute(
      'href',
      '/library'
    );
  });

  test('T-EBK-5 카탈로그가 전자책 강의를 알려 주면 상품 구성 조회 없이 바로 보낸다(느린 서버에서 멈추지 않게)', async () => {
    state.catalog = { ebookCourseId: 1003 };
    render(<EbookSalesEntry />);
    await waitFor(() =>
      expect(state.replace).toHaveBeenCalledWith('/courses/1003')
    );
    expect(state.offersEnabled.every((enabled) => enabled === false)).toBe(
      true
    );
  });

  test('거절: 카탈로그에 전자책 강의가 없으면 상품 구성 조회로 찾는다', async () => {
    state.catalog = { ebookCourseId: null };
    state.ebook = { courseId: 4, productId: 21, price: 99000 };
    render(<EbookSalesEntry />);
    await waitFor(() =>
      expect(state.replace).toHaveBeenCalledWith('/courses/4')
    );
    expect(state.offersEnabled).toContain(true);
  });
});
