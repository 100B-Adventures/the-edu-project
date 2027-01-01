import type { Metadata } from 'next';

import { InviteReturn } from '@/features/invite/components/invite-return';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function InviteReturnPage() {
  return <InviteReturn />;
}
