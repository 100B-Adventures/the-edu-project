'use client';

import { useSearchParams } from 'next/navigation';

import { InviteCodeForm } from '@/features/invite/components/invite-code-form';
import { StudyRoomInvite } from '@/features/invite/components/study-room-invite';

export default function InvitePage() {
  const token = useSearchParams().get('token');

  if (!token) return <InviteCodeForm />;
  return (
    <StudyRoomInvite
      key={token}
      token={token}
    />
  );
}
