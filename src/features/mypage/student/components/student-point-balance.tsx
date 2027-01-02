'use client';

import { useMyPointWalletQuery } from '@/features/point/hooks/use-point';
import { Button, StatusBadge } from '@/shared/components/ui';
import { Coins } from 'lucide-react';

import { RowIcon } from './row-icon';

export const StudentPointBalance = () => {
  const wallet = useMyPointWalletQuery();

  if (wallet.isLoading) {
    return (
      <div
        className="bg-surface-skeleton-alt h-row-min rounded-row animate-pulse"
        aria-label="포인트 잔액을 불러오는 중"
      />
    );
  }

  if (wallet.isError || !wallet.data) {
    return (
      <div className="border-system-warning bg-system-warning-alt rounded-row p-card-pad my-2 border">
        <p className="text-system-warning-text text-sm font-bold">
          포인트 잔액을 불러오지 못했어요.
        </p>
        <Button
          variant="outlined"
          size="xsmall"
          className="mt-content-gap"
          onClick={() => void wallet.refetch()}
        >
          포인트 다시 불러오기
        </Button>
      </div>
    );
  }

  return (
    <div
      className="border-gray-3 min-h-row-min gap-content-gap flex items-center border-t py-3"
      data-testid="student-point-balance"
    >
      <RowIcon icon={Coins} />
      <span className="min-w-0 flex-1">
        <b className="text-gray-12 block text-sm">포인트 잔액</b>
        <small className="text-gray-8 text-ui-choice block">
          현재 사용할 수 있는 포인트예요.
        </small>
      </span>
      <StatusBadge
        variant="default"
        label={`${wallet.data.balance.toLocaleString('ko-KR')} 포인트`}
      />
    </div>
  );
};
