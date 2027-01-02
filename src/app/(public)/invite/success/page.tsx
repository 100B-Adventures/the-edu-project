import { redirect } from 'next/navigation';

import { PRIVATE } from '@/shared/constants';

/** 옛 수락 성공 주소. 지금은 수업 화면에서 연결을 알리므로 내 수업으로 돌린다. */
export default function SuccessPage() {
  redirect(`${PRIVATE.MYPAGE}?tab=profile`);
}
