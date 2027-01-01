import { useEffect, useState } from 'react';

import { passwordResetRepository } from '@/entities/password-reset';

export type PasswordResetAvailability = 'checking' | 'on' | 'off' | 'unknown';

/** A15. 발송 스위치는 서버 설정 하나가 원본이라 화면을 열 때마다 묻는다. */
/** 확인이 이보다 늦으면 실패처럼 다뤄 입력 화면을 보인다. 늦게 온 답은 그대로 따른다. */
export const AVAILABILITY_WAIT_MS = 3000;

export const usePasswordResetAvailability = () => {
  const [availability, setAvailability] =
    useState<PasswordResetAvailability>('checking');

  useEffect(() => {
    let alive = true;
    const late = setTimeout(
      () => setAvailability((now) => (now === 'checking' ? 'unknown' : now)),
      AVAILABILITY_WAIT_MS
    );
    passwordResetRepository.isEnabled().then(
      (enabled) => alive && setAvailability(enabled ? 'on' : 'off'),
      () => alive && setAvailability('unknown')
    );
    return () => {
      alive = false;
      clearTimeout(late);
    };
  }, []);

  return availability;
};
