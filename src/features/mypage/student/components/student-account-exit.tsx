'use client';

import { useState } from 'react';

import { useAuth } from '@/features/auth/hooks/use-auth';
import WithdrawDialog from '@/features/settings/components/withdraw-dialog';
import { Button } from '@/shared/components/ui/button';

/** 시안 v3.25.2 마이페이지 맨 아래 작은 두 링크. 기존 로그아웃·탈퇴 확인 흐름만 잇는다. */
export const StudentAccountExit = () => {
  const { logout, isLoggingOut } = useAuth();
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  return (
    <>
      <div
        className="gap-content-gap flex items-center justify-center"
        data-testid="student-account-exit"
      >
        <Button
          variant="unstyled"
          size="none"
          type="button"
          className="font-caption-normal text-text-sub1 min-h-touch-min px-3 underline"
          disabled={isLoggingOut}
          onClick={() => void logout()}
          data-testid="student-logout"
        >
          로그아웃
        </Button>
        <Button
          variant="unstyled"
          size="none"
          type="button"
          className="font-caption-normal text-text-sub1 min-h-touch-min px-3 underline"
          onClick={() => setWithdrawOpen(true)}
          data-testid="student-withdraw"
        >
          탈퇴
        </Button>
      </div>
      <WithdrawDialog
        isOpen={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
      />
    </>
  );
};
