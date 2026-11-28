import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StudentOwnedProducts } from './student-owned-products';

const mocks = vi.hoisted(() => ({
  library: vi.fn(),
  program: vi.fn(),
}));

vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: {
    library: mocks.library,
    program: mocks.program,
  },
}));

const notFound = (data: unknown) => {
  const error = new AxiosError('진행 중인 프로그램 없음');
  error.response = {
    status: 404,
    statusText: 'Not Found',
    headers: {},
    config: { headers: {} } as never,
    data,
  };
  return error;
};

const programEnrollmentNotFound = () =>
  notFound({
    status: 404,
    code: 'PROGRAM_ENROLLMENT_NOT_FOUND',
    message: '진행 중인 58일 프로그램이 없습니다.',
  });

describe('S13 마이페이지 보유 상품', () => {
  beforeEach(() => {
    mocks.library.mockReset();
    mocks.program.mockReset();
  });

  it('58일 프로그램과 전자책을 실제 목적지에 연결한다', async () => {
    mocks.program.mockResolvedValue({
      enrollmentId: 11,
      courseTitle: '58일 오독공 프로그램',
      status: 'ACTIVE',
      currentDay: 4,
      totalDays: 58,
      bufferCoupons: 2,
      coupons: [],
    });
    mocks.library.mockResolvedValue([
      {
        ebookId: 7,
        title: '오독공 전자책',
        previewChapterCount: 1,
        chapterCount: 9,
      },
    ]);

    render(<StudentOwnedProducts />);

    expect(
      await screen.findByRole('link', { name: /58일 오독공 프로그램/ })
    ).toHaveAttribute('href', '/dashboard/student/program');
    expect(
      screen.getByRole('link', { name: /오독공 전자책/ })
    ).toHaveAttribute('href', '/library/7/chapters/1');
  });

  it('두 조회가 실제 미보유를 반환하면 0건 상태를 보인다', async () => {
    mocks.library.mockResolvedValue([]);
    mocks.program.mockRejectedValue(programEnrollmentNotFound());

    render(<StudentOwnedProducts />);

    expect(
      await screen.findByText('현재 이용 중인 프로그램이나 전자책이 없어요.')
    ).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('식별 코드가 없는 404는 0건으로 숨기지 않고 재시도 오류로 보인다', async () => {
    mocks.library.mockResolvedValue([]);
    mocks.program.mockRejectedValue(
      notFound({
        status: 404,
        error: 'Not Found',
        code: null,
        message: null,
        path: '/api/student/program',
      })
    );

    render(<StudentOwnedProducts />);

    expect(
      await screen.findByText('상품 정보를 불러오지 못했어요.')
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: '상품 다시 불러오기' })
    ).toBeVisible();
    expect(
      screen.queryByText('현재 이용 중인 프로그램이나 전자책이 없어요.')
    ).toBeNull();
  });

  it('조회 오류 뒤 사용자가 다시 불러오면 상품을 복구한다', async () => {
    mocks.library
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce([
        {
          ebookId: 8,
          title: '복구된 전자책',
          previewChapterCount: 1,
          chapterCount: 5,
        },
      ]);
    mocks.program.mockRejectedValue(programEnrollmentNotFound());

    render(<StudentOwnedProducts />);

    fireEvent.click(
      await screen.findByRole('button', { name: '상품 다시 불러오기' })
    );

    await waitFor(() => expect(mocks.library).toHaveBeenCalledTimes(2));
    expect(
      await screen.findByRole('link', { name: /복구된 전자책/ })
    ).toHaveAttribute('href', '/library/8/chapters/1');
  });
});
