import { notFound } from 'next/navigation';

import { FreeRoom } from '@/features/teaching-lesson/components/free-room';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

export default function StudentFreeRoomPage() {
  // 셸이 꺼져 있으면 새 URL 도 열지 않는다.
  if (!isMvpHShellEnabled()) notFound();
  return <FreeRoom />;
}
