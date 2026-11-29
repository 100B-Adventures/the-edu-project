import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GuardianManagementPanel } from './guardian-management-panel';

const mocks = vi.hoisted(() => ({
  role: 'ROLE_STUDENT',
  connected: vi.fn(),
  sent: vi.fn(),
  received: vi.fn(),
  search: vi.fn(),
  create: vi.fn(),
  accept: vi.fn(),
  reject: vi.fn(),
  remove: vi.fn(),
  connectedRefetch: vi.fn(),
  sentRefetch: vi.fn(),
  receivedRefetch: vi.fn(),
  searchRefetch: vi.fn(),
  allPages: vi.fn(),
  pageAggregateState: 'ready' as 'ready' | 'pending' | 'error',
}));

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>();
  return {
    ...actual,
    useQueries: (options: unknown) => mocks.allPages(options),
  };
});

vi.mock('@/store', () => ({
  useMemberStore: (selector: (state: unknown) => unknown) =>
    selector({ member: { role: mocks.role } }),
}));

vi.mock('@/features/dashboard/connect/hooks/use-connection', () => ({
  useConnectionList: (query: { page: number; size: number }) =>
    mocks.connected(query),
  useSentConnectionList: (query: { page: number; size: number }) =>
    mocks.sent(query),
  useReceivedConnectionList: (query: { page: number; size: number }) =>
    mocks.received(query),
  useSearchConnectionMembers: () => mocks.search(),
  useCreateConnection: () => ({ mutate: mocks.create, isPending: false }),
  useAcceptConnection: () => ({ mutate: mocks.accept, isPending: false }),
  useRejectConnection: () => ({ mutate: mocks.reject, isPending: false }),
  useDeleteConnection: () => ({ mutate: mocks.remove, isPending: false }),
}));

const connection = ({
  id,
  name,
  email,
  role = 'ROLE_PARENT',
  state = 'APPROVED',
}: {
  id: number;
  name: string;
  email: string;
  role?: 'ROLE_STUDENT' | 'ROLE_PARENT' | 'ROLE_TEACHER';
  state?: 'PENDING' | 'APPROVED';
}) => ({
  id,
  requesterEmail: 'student@example.com',
  recipientEmail: email,
  state,
  createdAt: '2026-11-29T00:00:00Z',
  updatedAt: '2026-11-29T00:00:00Z',
  acceptedAt: state === 'APPROVED' ? '2026-11-29T00:00:00Z' : null,
  opponent: { id: id + 100, email, name, role },
});

const queryResult = (
  items: ReturnType<typeof connection>[] = [],
  overrides: Record<string, unknown> = {}
) => ({
  data: {
    connectionList: items,
    page: 0,
    size: 50,
    totalPages: items.length ? 1 : 0,
    totalElements: items.length,
    last: true,
  },
  isLoading: false,
  isFetching: false,
  isError: false,
  refetch: vi.fn(),
  ...overrides,
});

const pagedQueryResult = (
  items: ReturnType<typeof connection>[],
  page: number,
  totalPages: number
) =>
  queryResult(items, {
    data: {
      connectionList: items,
      page,
      size: 50,
      totalPages,
      totalElements: 51,
      last: page === totalPages - 1,
    },
  });

describe('S13 보호자 연결 관리', () => {
  beforeEach(() => {
    mocks.role = 'ROLE_STUDENT';
    mocks.pageAggregateState = 'ready';
    vi.clearAllMocks();
    mocks.connected.mockReturnValue(
      queryResult([], { refetch: mocks.connectedRefetch })
    );
    mocks.sent.mockReturnValue(queryResult([], { refetch: mocks.sentRefetch }));
    mocks.received.mockReturnValue(
      queryResult([], { refetch: mocks.receivedRefetch })
    );
    mocks.search.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: mocks.searchRefetch,
    });
    mocks.allPages.mockImplementation(
      ({ queries }: { queries: Array<{ queryKey: readonly unknown[] }> }) =>
        queries.map(({ queryKey }) => {
          if (mocks.pageAggregateState === 'pending') {
            return {
              data: undefined,
              isPending: true,
              isFetching: true,
              isError: false,
              refetch: vi.fn(),
            };
          }
          if (mocks.pageAggregateState === 'error') {
            return {
              data: undefined,
              isPending: false,
              isFetching: false,
              isError: true,
              refetch: vi.fn(),
            };
          }

          const kind = queryKey[1];
          const query = queryKey[2] as { page: number; size: number };
          const result =
            kind === 'list'
              ? mocks.connected(query)
              : kind === 'sent'
                ? mocks.sent(query)
                : mocks.received(query);
          return {
            ...result,
            isPending: result.isLoading,
            isFetching: result.isFetching ?? false,
          };
        })
    );
  });

  it('T-GM-1 승인된 ROLE_PARENT만 연결 목록에 표시한다', () => {
    mocks.connected.mockReturnValue(
      queryResult([
        connection({ id: 1, name: '김보호', email: 'parent@example.com' }),
        connection({
          id: 2,
          name: '박선생',
          email: 'teacher@example.com',
          role: 'ROLE_TEACHER',
        }),
      ])
    );

    render(<GuardianManagementPanel />);

    expect(screen.getByText('김보호')).toBeVisible();
    expect(screen.queryByText('박선생')).toBeNull();
  });

  it('T-GM-2 보호자 0건이어도 검색 행동을 유지한다', () => {
    render(<GuardianManagementPanel />);

    expect(
      screen.getByText('연결된 보호자가 없어요. 아래에서 이메일로 찾아보세요.')
    ).toBeVisible();
    expect(screen.getByLabelText('보호자 이메일로 찾기')).toBeEnabled();
  });

  it('T-GM-3 기존 요청은 중복 제출을 막고 신규 보호자는 한 번만 요청한다', () => {
    mocks.sent.mockReturnValue(
      queryResult([
        connection({
          id: 3,
          name: '기존 보호자',
          email: 'existing@example.com',
          state: 'PENDING',
        }),
      ])
    );
    mocks.search.mockReturnValue({
      data: [
        {
          memberId: 103,
          email: 'existing@example.com',
          name: '기존 보호자',
          role: 'ROLE_PARENT',
        },
        {
          memberId: 104,
          email: 'new@example.com',
          name: '신규 보호자',
          role: 'ROLE_PARENT',
        },
      ],
      isLoading: false,
      isError: false,
      refetch: mocks.searchRefetch,
    });

    render(<GuardianManagementPanel />);
    fireEvent.change(screen.getByLabelText('보호자 이메일로 찾기'), {
      target: { value: '보호자' },
    });

    expect(screen.getByRole('button', { name: '연결 요청됨' })).toBeDisabled();
    const requestButton = screen.getByRole('button', { name: '연결 요청' });
    fireEvent.click(requestButton);
    fireEvent.click(requestButton);

    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.create).toHaveBeenCalledWith(
      'new@example.com',
      expect.objectContaining({
        onError: expect.any(Function),
        onSettled: expect.any(Function),
      })
    );
  });

  it('T-GM-4 받은 보호자 요청을 수락하거나 거절한다', () => {
    mocks.received.mockReturnValue(
      queryResult([
        connection({
          id: 7,
          name: '요청 보호자',
          email: 'request@example.com',
          state: 'PENDING',
        }),
      ])
    );

    render(<GuardianManagementPanel />);
    fireEvent.click(screen.getByRole('button', { name: '수락' }));
    fireEvent.click(screen.getByRole('button', { name: '거절' }));

    expect(mocks.accept).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ onError: expect.any(Function) })
    );
    expect(mocks.reject).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ onError: expect.any(Function) })
    );
  });

  it('T-GM-5 연결 해제는 확인 전 DELETE mutation을 호출하지 않는다', () => {
    mocks.connected.mockReturnValue(
      queryResult([
        connection({ id: 9, name: '김보호', email: 'parent@example.com' }),
      ])
    );

    render(<GuardianManagementPanel />);
    fireEvent.click(screen.getByRole('button', { name: '연결 해제' }));

    expect(mocks.remove).not.toHaveBeenCalled();
    expect(screen.getByText('보호자 연결을 해제할까요?')).toBeVisible();
    const confirmButtons = screen.getAllByRole('button', { name: '연결 해제' });
    const confirmButton = confirmButtons[confirmButtons.length - 1];
    if (!confirmButton) throw new Error('연결 해제 확인 버튼이 필요합니다.');
    fireEvent.click(confirmButton);

    expect(mocks.remove).toHaveBeenCalledWith(
      9,
      expect.objectContaining({
        onSuccess: expect.any(Function),
        onError: expect.any(Function),
      })
    );
  });

  it('T-GM-6 목록 실패를 0건으로 숨기지 않고 세 조회를 재시도한다', () => {
    mocks.connected.mockReturnValue(
      queryResult([], {
        data: undefined,
        isError: true,
        refetch: mocks.connectedRefetch,
      })
    );

    render(<GuardianManagementPanel />);
    fireEvent.click(
      screen.getByRole('button', { name: '연결 목록 다시 불러오기' })
    );

    expect(
      screen.getByText('보호자 연결 목록을 불러오지 못했어요.')
    ).toBeVisible();
    expect(screen.queryByText(/연결된 보호자가 없어요/)).toBeNull();
    expect(mocks.connectedRefetch).toHaveBeenCalledTimes(1);
    expect(mocks.sentRefetch).toHaveBeenCalledTimes(1);
    expect(mocks.receivedRefetch).toHaveBeenCalledTimes(1);
  });

  it('T-GM-7 보호자는 ROLE_STUDENT 조회·검색·요청·수락·거절·해제를 수행한다', () => {
    mocks.role = 'ROLE_PARENT';
    mocks.connected.mockReturnValue(
      queryResult([
        connection({
          id: 70,
          name: '연결 학생',
          email: 'connected-student@example.com',
          role: 'ROLE_STUDENT',
        }),
      ])
    );
    mocks.sent.mockReturnValue(
      queryResult([
        connection({
          id: 72,
          name: '요청 중 학생',
          email: 'pending-student@example.com',
          role: 'ROLE_STUDENT',
          state: 'PENDING',
        }),
      ])
    );
    mocks.received.mockReturnValue(
      queryResult([
        connection({
          id: 71,
          name: '요청 학생',
          email: 'student@example.com',
          role: 'ROLE_STUDENT',
          state: 'PENDING',
        }),
      ])
    );
    mocks.search.mockReturnValue({
      data: [
        {
          memberId: 73,
          email: 'new-student@example.com',
          name: '검색 학생',
          role: 'ROLE_STUDENT',
        },
      ],
      isLoading: false,
      isError: false,
      refetch: mocks.searchRefetch,
    });

    render(<GuardianManagementPanel />);
    fireEvent.change(screen.getByLabelText('학생 이메일로 찾기'), {
      target: { value: '검색 학생' },
    });
    fireEvent.click(screen.getByRole('button', { name: '연결 요청' }));
    fireEvent.click(screen.getByRole('button', { name: '수락' }));
    fireEvent.click(screen.getByRole('button', { name: '거절' }));
    fireEvent.click(screen.getByRole('button', { name: '연결 해제' }));
    const unlinkButtons = screen.getAllByRole('button', { name: '연결 해제' });
    const unlinkButton = unlinkButtons[unlinkButtons.length - 1];
    if (!unlinkButton) throw new Error('연결 해제 확인 버튼이 필요합니다.');
    fireEvent.click(unlinkButton);

    expect(screen.getByText('학생 연결 관리')).toBeVisible();
    expect(screen.getByText('연결 학생')).toBeVisible();
    expect(screen.getByText('요청 중 학생')).toBeVisible();
    expect(screen.getByText('요청 학생')).toBeVisible();
    expect(screen.getByText('검색 학생')).toBeVisible();
    expect(mocks.create).toHaveBeenCalledWith(
      'new-student@example.com',
      expect.objectContaining({
        onError: expect.any(Function),
        onSettled: expect.any(Function),
      })
    );
    expect(mocks.accept).toHaveBeenCalledWith(
      71,
      expect.objectContaining({ onError: expect.any(Function) })
    );
    expect(mocks.reject).toHaveBeenCalledWith(
      71,
      expect.objectContaining({ onError: expect.any(Function) })
    );
    expect(mocks.remove).toHaveBeenCalledWith(
      70,
      expect.objectContaining({
        onSuccess: expect.any(Function),
        onError: expect.any(Function),
      })
    );
  });

  it('T-GM-8 2페이지 마지막 요청 수락 후 유효한 1페이지로 복귀한다', () => {
    const firstPage = Array.from({ length: 50 }, (_, index) =>
      connection({
        id: 100 + index,
        name:
          index === 0
            ? '복구된 첫 페이지 보호자'
            : `첫 페이지 보호자 ${index + 1}`,
        email: `first-${index + 1}@example.com`,
        state: 'PENDING',
      })
    );
    const secondPage = [
      connection({
        id: 201,
        name: '둘째 페이지 보호자',
        email: 'second-page@example.com',
        state: 'PENDING',
      }),
    ];
    let shrunk = false;
    mocks.received.mockImplementation(({ page }: { page: number }) => {
      if (!shrunk) {
        return page === 0
          ? pagedQueryResult(firstPage, 0, 2)
          : pagedQueryResult(secondPage, 1, 2);
      }
      return page === 0
        ? pagedQueryResult(firstPage, 0, 1)
        : queryResult([], {
            data: {
              connectionList: [],
              page: 1,
              size: 50,
              totalPages: 1,
              totalElements: 50,
              last: true,
            },
          });
    });

    const { rerender } = render(<GuardianManagementPanel />);
    fireEvent.click(
      screen.getByRole('button', { name: '받은 연결 요청 다음 페이지' })
    );
    fireEvent.click(screen.getByRole('button', { name: '수락' }));
    shrunk = true;
    rerender(<GuardianManagementPanel />);

    expect(screen.getByText('복구된 첫 페이지 보호자')).toBeVisible();
    expect(screen.queryByText('둘째 페이지 보호자')).toBeNull();
    expect(
      screen.queryByRole('button', { name: '받은 연결 요청 다음 페이지' })
    ).toBeNull();
    expect(mocks.accept).toHaveBeenCalledWith(
      201,
      expect.objectContaining({ onError: expect.any(Function) })
    );
  });

  it('T-GM-9 미방문 2페이지 집계 전·오류·완료 상태에서 중복 요청을 안전하게 막는다', () => {
    const firstPage = Array.from({ length: 50 }, (_, index) =>
      connection({
        id: 300 + index,
        name: `첫 페이지 요청 ${index + 1}`,
        email: `sent-${index + 1}@example.com`,
        state: 'PENDING',
      })
    );
    const secondPage = [
      connection({
        id: 401,
        name: '둘째 페이지 요청',
        email: 'known-on-page-two@example.com',
        state: 'PENDING',
      }),
    ];
    mocks.sent.mockImplementation(({ page }: { page: number }) =>
      page === 0
        ? pagedQueryResult(firstPage, 0, 2)
        : pagedQueryResult(secondPage, 1, 2)
    );
    mocks.search.mockReturnValue({
      data: [
        {
          memberId: 401,
          email: 'known-on-page-two@example.com',
          name: '둘째 페이지 요청',
          role: 'ROLE_PARENT',
        },
      ],
      isLoading: false,
      isError: false,
      refetch: mocks.searchRefetch,
    });

    mocks.pageAggregateState = 'pending';
    const { rerender } = render(<GuardianManagementPanel />);
    fireEvent.change(screen.getByLabelText('보호자 이메일로 찾기'), {
      target: { value: 'known-on-page-two@example.com' },
    });
    expect(screen.getByRole('button', { name: '연결 확인 중' })).toBeDisabled();

    mocks.pageAggregateState = 'error';
    rerender(<GuardianManagementPanel />);
    expect(
      screen.getByRole('button', { name: '연결 확인 필요' })
    ).toBeDisabled();

    mocks.pageAggregateState = 'ready';
    rerender(<GuardianManagementPanel />);

    expect(screen.getByRole('button', { name: '연결 요청됨' })).toBeDisabled();
    expect(mocks.sent).toHaveBeenCalledWith({ page: 1, size: 50 });
    expect(
      screen.getByRole('button', { name: '보낸 연결 요청 다음 페이지' })
    ).toBeEnabled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
