import { useEffect, useState } from 'react';

import { passwordResetRepository } from '@/entities/password-reset';

export type PasswordResetAvailability = 'checking' | 'on' | 'off' | 'unknown';

/** A15. 발송 스위치는 서버 설정 하나가 원본이라 화면을 열 때마다 묻는다. */
export const usePasswordResetAvailability = () => {
  const [availability, setAvailability] =
    useState<PasswordResetAvailability>('checking');

  useEffect(() => {
    let alive = true;
    passwordResetRepository.isEnabled().then(
      (enabled) => alive && setAvailability(enabled ? 'on' : 'off'),
      () => alive && setAvailability('unknown')
    );
    return () => {
      alive = false;
    };
  }, []);

  return availability;
};
