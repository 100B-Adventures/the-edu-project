'use client';

import Link from 'next/link';

import { PUBLIC } from '@/shared/constants';

import { usePasswordResetAvailability } from '../hooks/use-password-reset-availability';

/** 로그인 칸의 "비밀번호 찾기"(pub.login G4). 발송이 켜진 것을 확인했을 때만 보인다(C25). */
export const FindPasswordLink = () => {
  const availability = usePasswordResetAvailability();
  if (availability !== 'on') return null;
  return (
    <Link
      href={PUBLIC.CORE.FIND_PASSWORD}
      className="focus-ring font-label-heading text-text-main min-h-touch-min mx-auto -mt-6 flex w-fit items-center underline underline-offset-4"
    >
      비밀번호 찾기
    </Link>
  );
};
