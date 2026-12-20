'use client';

import Link from 'next/link';

import { Button } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { ChevronRight, Users } from 'lucide-react';

import { useStudentGuardianConnections } from '../hooks/use-student-guardian-connections';
import { RowIcon } from './row-icon';

export const StudentGuardianConnection = () => {
  const connections = useStudentGuardianConnections();

  if (connections.isLoading) {
    return (
      <div
        className="bg-surface-skeleton-alt h-row-min rounded-row animate-pulse"
        aria-label="보호자 연결 정보를 불러오는 중"
      />
    );
  }

  if (connections.isError) {
    return (
      <div className="border-system-warning bg-system-warning-alt rounded-row p-card-pad border">
        <p className="text-system-warning-text text-sm font-bold">
          보호자 연결 정보를 불러오지 못했어요.
        </p>
        <div className="mt-content-gap flex flex-wrap items-center gap-2">
          <Button
            variant="outlined"
            size="xsmall"
            onClick={() => void connections.refetch()}
          >
            보호자 연결 다시 불러오기
          </Button>
          <Button
            asChild
            variant="ghost"
            size="xsmall"
          >
            <Link href={PRIVATE.DASHBOARD.CONNECTIONS}>연결 관리</Link>
          </Button>
        </div>
      </div>
    );
  }

  const guardians = connections.data ?? [];
  const guardianNames = guardians
    .map(
      (connection) =>
        connection.opponent.name.trim() || connection.opponent.email
    )
    .join(', ');

  // 시안 legacy day.me `.li`: 행 전체가 누르는 자리이고 오른쪽에 chevron 만 둔다.
  return (
    <Link
      href={PRIVATE.DASHBOARD.CONNECTIONS}
      aria-label="연결 관리"
      className="border-gray-3 min-h-row-min gap-content-gap flex items-center border-t py-3"
      data-testid="student-guardian-connection"
    >
      <RowIcon icon={Users} />
      <span className="min-w-0 flex-1">
        <b className="text-gray-12 block text-sm">보호자 연결</b>
        <small className="text-gray-8 text-ui-choice block truncate">
          {guardians.length === 0 ? '연결된 보호자가 없어요.' : guardianNames}
        </small>
      </span>
      <ChevronRight
        size={20}
        aria-hidden="true"
        className="text-gray-8 shrink-0"
      />
    </Link>
  );
};
