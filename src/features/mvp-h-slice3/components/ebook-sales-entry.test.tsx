import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { EbookSalesEntry } from './ebook-sales-entry';

const state = vi.hoisted(() => ({
  catalog: null as null | { ebookCourseId: number | null },
  catalogLoading: false,
  replace: vi.fn(),
  level: 'level',
  retry: vi.fn(),
  reload: vi.fn(),
  catalogError: false,
}));
vi.mock('../hooks/use-level-entry', () => ({
  useLevelEntry: () => ({ state: state.level, retry: state.retry }),
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ cancelQueries: vi.fn() }),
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
    error: state.catalogError,
    forbidden: false,
    reload: state.reload,
  }),
}));
describe('공개 전자책 진입 (시안 home.html:221·247·284, 대조표 #9)', () => {
  beforeEach(() => {
    state.catalog = null;
    state.catalogLoading = false;
    state.replace.mockClear();
    state.level = 'level';
    state.retry.mockClear();
    state.reload.mockClear();
    state.catalogError = false;
  });

  test('T-EBK-3 카탈로그가 알려 주는 전자책 강의의 판매 상세로 바로 보낸다', async () => {
    state.catalog = { ebookCourseId: 1003 };
    render(<EbookSalesEntry />);
    await waitFor(() =>
      expect(state.replace).toHaveBeenCalledWith('/courses/1003')
    );
  });

  test('T-EBK-4 카탈로그의 전자책 id 가 null 이면 다른 강의로 보내지 않고 이유와 서재 미리보기 길을 보여 준다(12-20 운영)', () => {
    state.catalog = { ebookCourseId: null };
    render(<EbookSalesEntry />);
    expect(state.replace).not.toHaveBeenCalled();
    expect(screen.getByText('전자책 판매를 준비하고 있어요')).toBeVisible();
    expect(screen.getByRole('link', { name: '서재 미리보기' })).toHaveAttribute(
      'href',
      '/library'
    );
  });

  test('T-EBK-5 카탈로그 조회가 실패하면(데이터 없음) 다른 강의로 보내지 않고 실패라고 말한다', () => {
    state.catalog = null;
    render(<EbookSalesEntry />);
    expect(state.replace).not.toHaveBeenCalled();
    expect(screen.getByText('불러오지 못했어요 · 다시')).toBeVisible();
    expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeEnabled();
  });

  test('T-EBK-6 1:1 학생에게는 막힌 레벨 테스트 대신 홈으로 가는 길을 준다', () => {
    state.catalog = { ebookCourseId: null };
    state.level = 'one';
    render(<EbookSalesEntry />);
    expect(screen.getByRole('link', { name: '홈으로' })).toHaveAttribute(
      'href',
      '/dashboard'
    );
    expect(screen.queryByRole('link', { name: '레벨 테스트 받기' })).toBeNull();
  });

  test('T-EBK-7 선생님에게는 학생 화면 안내와 학생 현황으로 가는 길만 준다', () => {
    state.catalog = { ebookCourseId: null };
    state.level = 'teacher';
    render(<EbookSalesEntry />);
    expect(screen.getByText('학생 화면이에요')).toBeVisible();
    expect(screen.getByRole('link', { name: '학생 현황으로' })).toHaveAttribute(
      'href',
      '/dashboard/teacher'
    );
    expect(screen.queryByRole('link', { name: '레벨 테스트 받기' })).toBeNull();
  });

  test('T-EBK-8 세션 조회가 실패하면 화면 안에서 다시 시도할 수 있다', () => {
    state.catalog = { ebookCourseId: null };
    state.level = 'session-error';
    render(<EbookSalesEntry />);
    expect(
      screen.getByText('로그인 정보를 불러오는 데 실패했습니다.')
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(state.retry).toHaveBeenCalled();
    expect(screen.queryByRole('link', { name: '레벨 테스트 받기' })).toBeNull();
  });

  test('T-EBK-9 학생 구분을 못 읽으면 다시 불러오기 하나만 둔다', () => {
    state.catalog = { ebookCourseId: null };
    state.level = 'error';
    render(<EbookSalesEntry />);
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(state.retry).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull();
  });

  test('T-EBK-10 상품 조회가 실패하면 실패라고 말하고 다시 불러온다', () => {
    state.catalog = null;
    state.catalogError = true;
    render(<EbookSalesEntry />);
    expect(screen.getByText('불러오지 못했어요 · 다시')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(state.reload).toHaveBeenCalledTimes(1);
    expect(state.retry).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: '서재 미리보기' })).toBeVisible();
  });

  test('T-EBK-11 상품 조회와 세션 조회가 함께 실패하면 버튼 하나가 둘 다 다시 읽는다', () => {
    state.catalog = null;
    state.catalogError = true;
    state.level = 'session-error';
    render(<EbookSalesEntry />);
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(state.reload).toHaveBeenCalledTimes(1);
    expect(state.retry).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: '다시 불러오기' })).toBeNull();
  });

  test('T-EBK-12 카탈로그를 다시 부르는 동안에는 실패 화면을 두고 버튼만 잠근다(갈 곳이 정해지기 전이다)', async () => {
    let finish = () => {};
    state.catalogError = true;
    // useSlice3Resource.reload 는 누른 그 자리에서 loading 을 켜고 error 를 끈다.
    state.reload.mockImplementationOnce(() => {
      state.catalogError = false;
      state.catalogLoading = true;
      return new Promise<void>((resolve) => {
        finish = resolve;
      });
    });
    const { rerender } = render(<EbookSalesEntry />);
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    rerender(<EbookSalesEntry />);
    expect(screen.getByText('불러오지 못했어요 · 다시')).toBeVisible();
    expect(screen.queryByText('전자책 판매 화면으로 가고 있어요')).toBeNull();
    expect(
      screen.getByRole('button', { name: '다시 불러오기' })
    ).toBeDisabled();

    // 다시 불러도 데이터가 없으면 실패 안내로 남고 버튼이 풀린다.
    state.catalogLoading = false;
    finish();
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: '다시 불러오기' })
      ).toBeEnabled()
    );
    expect(screen.getByText('불러오지 못했어요 · 다시')).toBeVisible();
  });

  test('T-EBK-13 다시 부른 카탈로그에 전자책이 있으면 판매 상세로 가는 중이라고 알린다', async () => {
    state.catalogError = true;
    state.reload.mockResolvedValueOnce(undefined);
    const { rerender } = render(<EbookSalesEntry />);
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    state.catalogError = false;
    state.catalog = { ebookCourseId: 1003 };
    rerender(<EbookSalesEntry />);
    expect(screen.getByText('전자책 판매 화면으로 가고 있어요')).toBeVisible();
    await waitFor(() =>
      expect(state.replace).toHaveBeenCalledWith('/courses/1003')
    );
  });
});
