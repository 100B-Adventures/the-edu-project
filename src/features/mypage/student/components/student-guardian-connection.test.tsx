import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StudentGuardianConnection } from './student-guardian-connection';

const mocks = vi.hoisted(() => ({
  connections: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('../hooks/use-student-guardian-connections', () => ({
  useStudentGuardianConnections: () => mocks.connections(),
}));

const connection = (
  name: string,
  role: 'ROLE_PARENT' | 'ROLE_TEACHER',
  state: 'PENDING' | 'APPROVED'
) => ({
  id: 1,
  requesterEmail: 'student@example.com',
  recipientEmail: 'guardian@example.com',
  state,
  createdAt: '2026-11-29T00:00:00Z',
  updatedAt: '2026-11-29T00:00:00Z',
  acceptedAt: state === 'APPROVED' ? '2026-11-29T00:00:00Z' : null,
  opponent: {
    id: 2,
    email: 'guardian@example.com',
    name,
    role,
  },
});

describe('S13 마이페이지 보호자 연결', () => {
  beforeEach(() => {
    mocks.refetch.mockReset();
  });

  it('승인된 보호자 상대 이름과 연결 관리 목적지를 표시한다', () => {
    mocks.connections.mockReturnValue({
      data: [connection('김보호', 'ROLE_PARENT', 'APPROVED')],
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });

    render(<StudentGuardianConnection />);

    expect(screen.getByText('김보호')).toBeVisible();
    expect(screen.queryByText('박선생')).toBeNull();
    expect(screen.queryByText('이보호')).toBeNull();
    expect(screen.getByRole('link', { name: '연결 관리' })).toHaveAttribute(
      'href',
      '/dashboard/connections'
    );
  });

  it('승인된 보호자 연결이 없으면 정상 0건으로 표시한다', () => {
    mocks.connections.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });

    render(<StudentGuardianConnection />);

    expect(screen.getByText('연결된 보호자가 없어요.')).toBeVisible();
    expect(screen.getByRole('link', { name: '연결 관리' })).toHaveAttribute(
      'href',
      '/dashboard/connections'
    );
  });

  it('조회 오류를 0건으로 숨기지 않고 재시도와 관리 진입을 유지한다', () => {
    mocks.connections.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: mocks.refetch,
    });

    render(<StudentGuardianConnection />);

    expect(
      screen.getByText('보호자 연결 정보를 불러오지 못했어요.')
    ).toBeVisible();
    expect(screen.queryByText('연결된 보호자가 없어요.')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: '보호자 연결 다시 불러오기' })
    );
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: '연결 관리' })).toHaveAttribute(
      'href',
      '/dashboard/connections'
    );
  });
});
