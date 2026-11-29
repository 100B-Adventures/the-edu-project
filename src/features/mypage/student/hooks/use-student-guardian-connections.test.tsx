import type { ConnectListItemDTO, ConnectListPageDTO } from '@/entities/connect';
import { repository } from '@/entities/connect';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StudentGuardianConnection } from '../components/student-guardian-connection';

vi.mock('@/entities/connect', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/entities/connect')>();
  return {
    ...actual,
    repository: {
      connect: {
        ...actual.repository.connect,
        getConnectionList: vi.fn(),
      },
    },
  };
});

const getConnectionList = vi.mocked(
  repository.connect.getConnectionList
);

const connection = (
  id: number,
  name: string,
  role: 'ROLE_PARENT' | 'ROLE_TEACHER'
): ConnectListItemDTO => ({
  id,
  requesterEmail: 'student@example.com',
  recipientEmail: `${id}@example.com`,
  state: 'APPROVED',
  createdAt: '2026-11-29T00:00:00Z',
  updatedAt: '2026-11-29T00:00:00Z',
  acceptedAt: '2026-11-29T00:00:00Z',
  opponent: {
    id: id + 100,
    email: `${id}@example.com`,
    name,
    role,
  },
});

const page = (
  pageNumber: number,
  totalPages: number,
  items: ConnectListItemDTO[]
): ConnectListPageDTO => ({
  connectionList: items,
  page: pageNumber,
  size: 10,
  totalPages,
  totalElements: totalPages * 10,
  last: pageNumber === totalPages - 1,
});

const wrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  Wrapper.displayName = 'StudentGuardianConnectionTestWrapper';
  return Wrapper;
};

describe('S13 보호자 연결 전체 페이지 조회', () => {
  beforeEach(() => {
    getConnectionList.mockReset();
  });

  it('첫 페이지 교사 10명 뒤 두 번째 페이지의 보호자를 표시한다', async () => {
    const teachers = Array.from({ length: 10 }, (_, index) =>
      connection(index + 1, `교사 ${index + 1}`, 'ROLE_TEACHER')
    );
    getConnectionList
      .mockResolvedValueOnce(page(0, 2, teachers))
      .mockResolvedValueOnce(
        page(1, 2, [connection(11, '두 번째 페이지 보호자', 'ROLE_PARENT')])
      );

    render(<StudentGuardianConnection />, { wrapper: wrapper() });

    expect(await screen.findByText('두 번째 페이지 보호자')).toBeVisible();
    expect(screen.queryByText('연결된 보호자가 없어요.')).toBeNull();
    expect(getConnectionList).toHaveBeenNthCalledWith(1, {
      page: 0,
      size: 10,
      sort: ['acceptedDate,DESC'],
    });
    expect(getConnectionList).toHaveBeenNthCalledWith(2, {
      page: 1,
      size: 10,
      sort: ['acceptedDate,DESC'],
    });
  });

  it('두 번째 페이지 실패를 0건으로 숨기지 않고 재시도 후 복구한다', async () => {
    const teachers = Array.from({ length: 10 }, (_, index) =>
      connection(index + 1, `교사 ${index + 1}`, 'ROLE_TEACHER')
    );
    getConnectionList
      .mockResolvedValueOnce(page(0, 2, teachers))
      .mockRejectedValueOnce(new Error('page 2 failed'))
      .mockResolvedValueOnce(page(0, 2, teachers))
      .mockResolvedValueOnce(
        page(1, 2, [connection(11, '복구된 보호자', 'ROLE_PARENT')])
      );

    render(<StudentGuardianConnection />, { wrapper: wrapper() });

    expect(
      await screen.findByText('보호자 연결 정보를 불러오지 못했어요.')
    ).toBeVisible();
    expect(screen.queryByText('연결된 보호자가 없어요.')).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: '보호자 연결 다시 불러오기' })
    );

    expect(await screen.findByText('복구된 보호자')).toBeVisible();
    expect(getConnectionList).toHaveBeenCalledTimes(4);
  });
});
