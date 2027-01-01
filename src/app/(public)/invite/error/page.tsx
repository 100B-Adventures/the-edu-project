'use client';

import { useSearchParams } from 'next/navigation';

import { InviteErrorContent } from '@/features/invite/components/invite-error-content';
import { type ErrorReason, isErrorReason } from '@/features/invite/types';

export default function ErrorPage() {
  const searchParams = useSearchParams();
  const reasonParam = searchParams.get('reason');
  const reason: ErrorReason = isErrorReason(reasonParam as string)
    ? (reasonParam as ErrorReason)
    : 'INVALID_LINK';

  return (
    <InviteErrorContent
      reason={reason}
      token={searchParams.get('token')}
    />
  );
}
